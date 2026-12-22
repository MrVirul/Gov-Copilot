package gemini

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	"google.golang.org/genai"

	"github.com/virul/gov-copilot/internal/config"
)

const (
	userAgentHeader   = "aistudio-build"
	transientRetryGap = 450 * time.Millisecond
)

// InlineBlob represents an in-memory binary attachment sent to Gemini.
type InlineBlob struct {
	MIMEType string
	Data     []byte
}

// Part represents a single multimodal content part (text or inline binary data).
type Part struct {
	Text       string
	InlineData *InlineBlob
}

// GenerateRequest describes a model-agnostic Gemini generation call.
type GenerateRequest struct {
	Parts              []Part
	SystemInstruction  string
	ResponseMIMEType   string
	ResponseSchema     *genai.Schema
	MaxOutputTokens    int32
	EnableGoogleSearch bool
	PreferFastModel    bool
}

// GroundingChunk captures a single web citation from Gemini Search Grounding.
type GroundingChunk struct {
	URI   string
	Title string
}

// GenerateResponse contains the extracted text and optional grounding metadata.
type GenerateResponse struct {
	Text                 string
	GroundingChunks      []GroundingChunk
	SearchEntryPointHTML string
}

type invokeFunc func(
	ctx context.Context,
	apiKey string,
	model string,
	contents []*genai.Content,
	cfg *genai.GenerateContentConfig,
) (*genai.GenerateContentResponse, error)

// ResilientClient wraps google.golang.org/genai with thread-safe multi-key round-robin
// pooling, per-(key, model) 429 cooldowns, primary/fallback model failover, and isolated
// Google Search Grounding fallback.
type ResilientClient struct {
	cfg    config.Config
	logger *slog.Logger

	mu                     sync.Mutex
	clientPool             map[string]*genai.Client
	cooldownByKeyAndModel  map[string]time.Time
	groundingCooldownByKey map[string]time.Time
	roundRobinCursor       int

	now    func() time.Time
	sleep  func(context.Context, time.Duration) error
	invoke invokeFunc
}

// NewResilientClient constructs a ResilientClient using the provided config and logger.
func NewResilientClient(cfg config.Config, logger *slog.Logger) *ResilientClient {
	if logger == nil {
		logger = slog.Default()
	}

	c := &ResilientClient{
		cfg:                    cfg,
		logger:                 logger,
		clientPool:             make(map[string]*genai.Client),
		cooldownByKeyAndModel:  make(map[string]time.Time),
		groundingCooldownByKey: make(map[string]time.Time),
		now:                    time.Now,
		sleep:                  sleepWithContext,
	}
	c.invoke = c.invokeSDK
	return c
}

func sleepWithContext(ctx context.Context, d time.Duration) error {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}

func (c *ResilientClient) getOrCreateSDKClient(ctx context.Context, apiKey string) (*genai.Client, error) {
	c.mu.Lock()
	existing, ok := c.clientPool[apiKey]
	c.mu.Unlock()
	if ok {
		return existing, nil
	}

	headers := make(http.Header)
	headers.Set("User-Agent", userAgentHeader)

	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:  apiKey,
		Backend: genai.BackendGeminiAPI,
		HTTPOptions: genai.HTTPOptions{
			Headers: headers,
		},
	})
	if err != nil {
		return nil, fmt.Errorf("create genai client: %w", err)
	}

	c.mu.Lock()
	if raced, exists := c.clientPool[apiKey]; exists {
		c.mu.Unlock()
		return raced, nil
	}
	c.clientPool[apiKey] = client
	c.mu.Unlock()
	return client, nil
}

func (c *ResilientClient) invokeSDK(
	ctx context.Context,
	apiKey string,
	model string,
	contents []*genai.Content,
	cfg *genai.GenerateContentConfig,
) (*genai.GenerateContentResponse, error) {
	client, err := c.getOrCreateSDKClient(ctx, apiKey)
	if err != nil {
		return nil, err
	}
	return client.Models.GenerateContent(ctx, model, contents, cfg)
}

// Generate executes a resilient Gemini request with key rotation, cooldown tracking,
// model fallback, and isolated Google Search Grounding fallback.
func (c *ResilientClient) Generate(ctx context.Context, req GenerateRequest) (*GenerateResponse, error) {
	keys, err := c.cfg.LoadGeminiAPIKeys()
	if err != nil {
		return nil, err
	}

	modelOrder := []string{c.cfg.PrimaryModel, c.cfg.FallbackModel}
	if req.PreferFastModel {
		modelOrder = []string{c.cfg.FallbackModel, c.cfg.PrimaryModel}
	}

	contents := buildContents(req.Parts)
	baseConfig := buildBaseConfig(req)

	var lastErr error

	// If Google Search Grounding is requested, attempt it on the primary model only
	// using keys not in grounding cooldown. Grounding quota failures (429) are
	// isolated from the main key cooldown pool and fall back to ungrounded generation.
	if req.EnableGoogleSearch {
		if c.cfg.SearchGroundingEnabled() {
			primaryModel := modelOrder[0]
			groundedConfig := cloneConfig(baseConfig)
			groundedConfig.Tools = []*genai.Tool{{GoogleSearch: &genai.GoogleSearch{}}}

			now := c.now()
			orderedIndices := c.getOrderedKeyIndices(keys, primaryModel)
			groundedCandidates := make([]int, 0, len(orderedIndices))

			c.mu.Lock()
			for _, idx := range orderedIndices {
				until := c.groundingCooldownByKey[keys[idx]]
				if !now.Before(until) {
					groundedCandidates = append(groundedCandidates, idx)
				}
			}
			c.mu.Unlock()

			for i, keyIdx := range groundedCandidates {
				apiKey := keys[keyIdx]
				resp, callErr := c.callModel(ctx, apiKey, primaryModel, contents, groundedConfig)
				if callErr == nil {
					return extractResponse(resp), nil
				}

				lastErr = callErr
				if ctx.Err() != nil {
					return nil, ctx.Err()
				}

				if isRateLimitError(callErr) {
					c.mu.Lock()
					c.groundingCooldownByKey[apiKey] = c.now().Add(c.cfg.GroundingCooldown)
					c.mu.Unlock()
					c.logger.Warn("gemini key hit grounding quota/429; cooling grounding",
						slog.Int("keyIndex", keyIdx+1),
						slog.String("model", primaryModel),
						slog.Duration("cooldown", c.cfg.GroundingCooldown),
					)
					continue
				}

				if isTransientUnavailableError(callErr) {
					if i < len(groundedCandidates)-1 {
						if sleepErr := c.sleep(ctx, transientRetryGap); sleepErr != nil {
							return nil, sleepErr
						}
					}
					continue
				}

				c.logger.Warn("grounded call failed; falling back to ungrounded generation",
					slog.String("model", primaryModel),
					slog.String("error", callErr.Error()),
				)
				break
			}
		}
		// Fall back to ungrounded generation without tools (baseConfig already omits tools).
	}

	for _, model := range modelOrder {
		candidateIndices := c.getOrderedKeyIndices(keys, model)
		for i, keyIdx := range candidateIndices {
			apiKey := keys[keyIdx]
			resp, callErr := c.callModel(ctx, apiKey, model, contents, baseConfig)
			if callErr == nil {
				return extractResponse(resp), nil
			}

			lastErr = callErr
			if ctx.Err() != nil {
				return nil, ctx.Err()
			}

			rateLimited := isRateLimitError(callErr)
			transient := isTransientUnavailableError(callErr)
			if !rateLimited && !transient {
				return nil, callErr
			}

			if rateLimited {
				c.mu.Lock()
				c.cooldownByKeyAndModel[cooldownMapKey(apiKey, model)] = c.now().Add(c.cfg.KeyCooldown)
				c.mu.Unlock()
				c.logger.Warn("gemini key hit 429; rotating to next key/model",
					slog.Int("keyIndex", keyIdx+1),
					slog.String("model", model),
				)
				continue
			}

			if i < len(candidateIndices)-1 {
				if sleepErr := c.sleep(ctx, transientRetryGap); sleepErr != nil {
					return nil, sleepErr
				}
			}
		}
	}

	if lastErr != nil {
		return nil, lastErr
	}
	return nil, errors.New("gemini request failed without an upstream error")
}

func (c *ResilientClient) callModel(
	ctx context.Context,
	apiKey string,
	model string,
	contents []*genai.Content,
	baseCfg *genai.GenerateContentConfig,
) (*genai.GenerateContentResponse, error) {
	callCfg := cloneConfig(baseCfg)
	if model == c.cfg.PrimaryModel {
		callCfg.ThinkingConfig = &genai.ThinkingConfig{
			ThinkingLevel: genai.ThinkingLevelLow,
		}
	} else {
		callCfg.ThinkingConfig = nil
	}
	return c.invoke(ctx, apiKey, model, contents, callCfg)
}

func (c *ResilientClient) getOrderedKeyIndices(keys []string, model string) []int {
	total := len(keys)
	if total == 0 {
		return nil
	}

	c.mu.Lock()
	defer c.mu.Unlock()

	now := c.now()
	start := c.roundRobinCursor % total
	c.roundRobinCursor = (c.roundRobinCursor + 1) % total

	healthy := make([]int, 0, total)
	cooling := make([]int, 0, total)

	for offset := 0; offset < total; offset++ {
		idx := (start + offset) % total
		until := c.cooldownByKeyAndModel[cooldownMapKey(keys[idx], model)]
		if !now.Before(until) {
			healthy = append(healthy, idx)
		} else {
			cooling = append(cooling, idx)
		}
	}

	if len(healthy) > 0 {
		return healthy
	}

	sort.Slice(cooling, func(i, j int) bool {
		ti := c.cooldownByKeyAndModel[cooldownMapKey(keys[cooling[i]], model)]
		tj := c.cooldownByKeyAndModel[cooldownMapKey(keys[cooling[j]], model)]
		return ti.Before(tj)
	})
	return cooling[:1]
}

func cooldownMapKey(apiKey, model string) string {
	return apiKey + ":" + model
}

func buildContents(parts []Part) []*genai.Content {
	genaiParts := make([]*genai.Part, 0, len(parts))
	for _, p := range parts {
		if p.InlineData != nil {
			genaiParts = append(genaiParts, genai.NewPartFromBytes(p.InlineData.Data, p.InlineData.MIMEType))
		}
		if p.Text != "" {
			genaiParts = append(genaiParts, genai.NewPartFromText(p.Text))
		}
	}
	return []*genai.Content{
		{
			Role:  genai.RoleUser,
			Parts: genaiParts,
		},
	}
}

func buildBaseConfig(req GenerateRequest) *genai.GenerateContentConfig {
	cfg := &genai.GenerateContentConfig{
		ResponseMIMEType: req.ResponseMIMEType,
		ResponseSchema:   req.ResponseSchema,
		MaxOutputTokens:  req.MaxOutputTokens,
	}
	if req.SystemInstruction != "" {
		cfg.SystemInstruction = genai.NewContentFromText(req.SystemInstruction, genai.RoleUser)
	}
	return cfg
}

func cloneConfig(src *genai.GenerateContentConfig) *genai.GenerateContentConfig {
	if src == nil {
		return &genai.GenerateContentConfig{}
	}
	cp := *src
	return &cp
}

func extractResponse(resp *genai.GenerateContentResponse) *GenerateResponse {
	out := &GenerateResponse{}
	if resp == nil {
		return out
	}

	out.Text = strings.TrimSpace(resp.Text())

	if len(resp.Candidates) > 0 && resp.Candidates[0] != nil && resp.Candidates[0].GroundingMetadata != nil {
		gm := resp.Candidates[0].GroundingMetadata
		if gm.SearchEntryPoint != nil {
			out.SearchEntryPointHTML = gm.SearchEntryPoint.RenderedContent
		}
		if len(gm.GroundingChunks) > 0 {
			out.GroundingChunks = make([]GroundingChunk, 0, len(gm.GroundingChunks))
			for _, chunk := range gm.GroundingChunks {
				if chunk != nil && chunk.Web != nil {
					out.GroundingChunks = append(out.GroundingChunks, GroundingChunk{
						URI:   chunk.Web.URI,
						Title: chunk.Web.Title,
					})
				}
			}
		}
	}

	return out
}

func extractStatusCode(err error) int {
	var apiErr genai.APIError
	if errors.As(err, &apiErr) {
		return apiErr.Code
	}
	var apiErrPtr *genai.APIError
	if errors.As(err, &apiErrPtr) && apiErrPtr != nil {
		return apiErrPtr.Code
	}
	return 0
}

func isRateLimitError(err error) bool {
	if err == nil {
		return false
	}
	if extractStatusCode(err) == http.StatusTooManyRequests {
		return true
	}
	lower := strings.ToLower(err.Error())
	return strings.Contains(lower, "429") ||
		strings.Contains(lower, "resource_exhausted") ||
		strings.Contains(lower, "quota")
}

func isTransientUnavailableError(err error) bool {
	if err == nil {
		return false
	}
	code := extractStatusCode(err)
	if code == http.StatusServiceUnavailable || code == http.StatusInternalServerError {
		return true
	}
	msg := err.Error()
	return strings.Contains(msg, "503") ||
		strings.Contains(msg, "500") ||
		strings.Contains(msg, "UNAVAILABLE") ||
		strings.Contains(msg, "high demand") ||
		strings.Contains(msg, "ETIMEDOUT") ||
		strings.Contains(msg, "fetch failed") ||
		strings.Contains(strings.ToLower(msg), "timeout")
}
