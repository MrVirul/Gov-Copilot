package gemini

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"google.golang.org/genai"

	"github.com/virul/gov-copilot/internal/config"
)

func makeTextResp(text string) *genai.GenerateContentResponse {
	return &genai.GenerateContentResponse{
		Candidates: []*genai.Candidate{
			{
				Content: &genai.Content{
					Parts: []*genai.Part{
						{Text: text},
					},
				},
			},
		},
	}
}

func newTestClient(keys []string, invoke invokeFunc) *ResilientClient {
	cfg := config.Config{
		PrimaryModel:      config.DefaultPrimaryModel,
		FallbackModel:     config.DefaultFallbackModel,
		KeyCooldown:       time.Minute,
		GroundingCooldown: 10 * time.Minute,
		StaticKeys:        keys,
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	c := NewResilientClient(cfg, logger)
	c.invoke = invoke
	c.sleep = func(context.Context, time.Duration) error { return nil }
	return c
}

func TestResilientClient_RotatesKeyOn429AndFallsBackToSecondaryModel(t *testing.T) {
	type call struct {
		key      string
		model    string
		thinking genai.ThinkingLevel
	}
	var calls []call

	c := newTestClient([]string{"k1", "k2"}, func(
		_ context.Context,
		apiKey, model string,
		_ []*genai.Content,
		cfg *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		var lvl genai.ThinkingLevel
		if cfg != nil && cfg.ThinkingConfig != nil {
			lvl = cfg.ThinkingConfig.ThinkingLevel
		}
		calls = append(calls, call{key: apiKey, model: model, thinking: lvl})

		if model == config.DefaultPrimaryModel {
			return nil, genai.APIError{Code: 429, Message: "RESOURCE_EXHAUSTED"}
		}
		return makeTextResp(`{"ok":true}`), nil
	})

	resp, err := c.Generate(context.Background(), GenerateRequest{
		Parts: []Part{{Text: "hello"}},
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Text != `{"ok":true}` {
		t.Fatalf("got text %q, want %q", resp.Text, `{"ok":true}`)
	}

	if len(calls) != 3 {
		t.Fatalf("expected 3 calls (2 primary 429s + 1 fallback success), got %d: %+v", len(calls), calls)
	}
	if calls[0].model != config.DefaultPrimaryModel || calls[0].thinking != genai.ThinkingLevelLow {
		t.Fatalf("expected primary model with LOW thinking level, got %+v", calls[0])
	}
	if calls[2].model != config.DefaultFallbackModel || calls[2].thinking != "" {
		t.Fatalf("expected fallback model with stripped thinking config, got %+v", calls[2])
	}
}

func TestResilientClient_Grounding429IsolatedAndFallsBackUngrounded(t *testing.T) {
	var seenTools []bool

	c := newTestClient([]string{"k1"}, func(
		_ context.Context,
		apiKey, model string,
		_ []*genai.Content,
		cfg *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		hasTools := cfg != nil && len(cfg.Tools) > 0
		seenTools = append(seenTools, hasTools)
		if hasTools {
			return nil, genai.APIError{Code: 429, Message: "grounding quota exceeded"}
		}
		return makeTextResp("ungrounded answer"), nil
	})

	resp, err := c.Generate(context.Background(), GenerateRequest{
		Parts:              []Part{{Text: "fees?"}},
		EnableGoogleSearch: true,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Text != "ungrounded answer" {
		t.Fatalf("got %q, want ungrounded answer", resp.Text)
	}
	if len(seenTools) != 2 || !seenTools[0] || seenTools[1] {
		t.Fatalf("expected grounded attempt followed by ungrounded fallback, got %v", seenTools)
	}

	// Second call should skip grounded call for k1 because k1 is in grounding cooldown.
	seenTools = nil
	resp, err = c.Generate(context.Background(), GenerateRequest{
		Parts:              []Part{{Text: "fees again?"}},
		EnableGoogleSearch: true,
	})
	if err != nil {
		t.Fatalf("unexpected error on second call: %v", err)
	}
	if len(seenTools) != 1 || seenTools[0] {
		t.Fatalf("expected grounding cooldown to skip grounded call, got %v", seenTools)
	}
}

func TestResilientClient_PreferFastModelOrdersFallbackFirst(t *testing.T) {
	var models []string
	c := newTestClient([]string{"k1"}, func(
		_ context.Context,
		_, model string,
		_ []*genai.Content,
		_ *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		models = append(models, model)
		return makeTextResp("fast"), nil
	})

	_, err := c.Generate(context.Background(), GenerateRequest{
		Parts:           []Part{{Text: "check"}},
		PreferFastModel: true,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(models) != 1 || models[0] != config.DefaultFallbackModel {
		t.Fatalf("expected fast model first, got %v", models)
	}
}

func TestResilientClient_NonRetryableErrorFailsFast(t *testing.T) {
	attempts := 0
	c := newTestClient([]string{"k1", "k2"}, func(
		_ context.Context,
		_, _ string,
		_ []*genai.Content,
		_ *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		attempts++
		return nil, genai.APIError{Code: 400, Message: "INVALID_ARGUMENT"}
	})

	_, err := c.Generate(context.Background(), GenerateRequest{
		Parts: []Part{{Text: "bad"}},
	})
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if attempts != 1 {
		t.Fatalf("expected fail-fast after 1 attempt, got %d", attempts)
	}
}

func TestResilientClient_ExtractsGroundingMetadata(t *testing.T) {
	c := newTestClient([]string{"k1"}, func(
		_ context.Context,
		_, _ string,
		_ []*genai.Content,
		_ *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		resp := makeTextResp("  official reply  ")
		resp.Candidates[0].GroundingMetadata = &genai.GroundingMetadata{
			SearchEntryPoint: &genai.SearchEntryPoint{
				RenderedContent: "<div>suggestions</div>",
			},
			GroundingChunks: []*genai.GroundingChunk{
				{Web: &genai.GroundingChunkWeb{URI: "https://www.immigration.gov.lk", Title: "Immigration"}},
			},
		}
		return resp, nil
	})

	resp, err := c.Generate(context.Background(), GenerateRequest{
		Parts:              []Part{{Text: "passport"}},
		EnableGoogleSearch: true,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Text != "official reply" {
		t.Fatalf("unexpected text: %q", resp.Text)
	}
	if resp.SearchEntryPointHTML != "<div>suggestions</div>" {
		t.Fatalf("unexpected html: %q", resp.SearchEntryPointHTML)
	}
	if len(resp.GroundingChunks) != 1 || resp.GroundingChunks[0].URI != "https://www.immigration.gov.lk" {
		t.Fatalf("unexpected chunks: %+v", resp.GroundingChunks)
	}
}

func TestResilientClient_RespectsContextCancellationOnTransientError(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	c := newTestClient([]string{"k1", "k2"}, func(
		_ context.Context,
		_, _ string,
		_ []*genai.Content,
		_ *genai.GenerateContentConfig,
	) (*genai.GenerateContentResponse, error) {
		cancel()
		return nil, errors.New("503 UNAVAILABLE")
	})

	_, err := c.Generate(ctx, GenerateRequest{Parts: []Part{{Text: "hi"}}})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
}
