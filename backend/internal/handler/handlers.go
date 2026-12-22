package handler

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/virul/gov-copilot/internal/config"
	"github.com/virul/gov-copilot/internal/domain"
)

// OODValidator defines the OOD validation use-case required by the HTTP handler.
type OODValidator interface {
	Validate(ctx context.Context, req domain.ValidateOodRequest) (domain.OodValidationResult, error)
}

// FormAnalyzer defines the form analysis use-case required by the HTTP handler.
type FormAnalyzer interface {
	Analyze(ctx context.Context, req domain.AnalyzeFormRequest) (domain.FormAnalysis, error)
}

// DocumentVerifier defines the document verification use-case required by the HTTP handler.
type DocumentVerifier interface {
	Verify(ctx context.Context, req domain.VerifyDocumentRequest) (domain.DocumentVerificationResult, error)
}

// HelperAsker defines the Quick Helper Q&A use-case required by the HTTP handler.
type HelperAsker interface {
	Ask(ctx context.Context, req domain.AskHelperRequest) (domain.AskHelperResponse, error)
}

// Handlers holds all Fiber route handlers and their consumer-defined service dependencies.
type Handlers struct {
	ood               OODValidator
	form              FormAnalyzer
	verify            DocumentVerifier
	helper            HelperAsker
	logger            *slog.Logger
	requestTimeout    time.Duration
	oodTimeout        time.Duration
	maxAskHelperBytes int
}

// NewHandlers constructs a Handlers bundle with the given services and configuration.
func NewHandlers(
	ood OODValidator,
	form FormAnalyzer,
	verify DocumentVerifier,
	helper HelperAsker,
	cfg config.Config,
	logger *slog.Logger,
) *Handlers {
	if logger == nil {
		logger = slog.Default()
	}
	reqTimeout := cfg.RequestTimeout
	if reqTimeout <= 0 {
		reqTimeout = config.DefaultRequestTimeout
	}
	oodTimeout := cfg.OODTimeout
	if oodTimeout <= 0 {
		oodTimeout = config.DefaultOODTimeout
	}
	maxAskBytes := cfg.MaxAskHelperBytes
	if maxAskBytes <= 0 {
		maxAskBytes = config.DefaultMaxAskHelperBytes
	}

	return &Handlers{
		ood:               ood,
		form:              form,
		verify:            verify,
		helper:            helper,
		logger:            logger,
		requestTimeout:    reqTimeout,
		oodTimeout:        oodTimeout,
		maxAskHelperBytes: maxAskBytes,
	}
}

// Health handles GET /health.
func (h *Handlers) Health(c *fiber.Ctx) error {
	return c.Status(http.StatusOK).JSON(fiber.Map{
		"status":  "ok",
		"service": "gov-copilot-api",
	})
}

// ValidateOOD handles POST /api/validate-ood.
func (h *Handlers) ValidateOOD(c *fiber.Ctx) error {
	var req domain.ValidateOodRequest
	if err := json.Unmarshal(c.Body(), &req); err != nil {
		return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
			Error: "Invalid JSON request body.",
		})
	}

	ctx, cancel := context.WithTimeout(c.UserContext(), h.oodTimeout)
	defer cancel()

	result, err := h.ood.Validate(ctx, req)
	if err != nil {
		status, message := domain.FormatGeminiAPIError(err)
		h.logger.Warn("validate-ood failed", slog.Int("status", status), slog.String("message", message))
		return c.Status(status).JSON(domain.ErrorResponse{Error: message})
	}

	return c.Status(http.StatusOK).JSON(result)
}

// AnalyzeForm handles POST /api/analyze-form.
func (h *Handlers) AnalyzeForm(c *fiber.Ctx) error {
	var req domain.AnalyzeFormRequest
	if err := json.Unmarshal(c.Body(), &req); err != nil {
		return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
			Error: "Invalid JSON request body.",
		})
	}

	ctx, cancel := context.WithTimeout(c.UserContext(), h.requestTimeout)
	defer cancel()

	result, err := h.form.Analyze(ctx, req)
	if err != nil {
		status, message := domain.FormatGeminiAPIError(err)
		h.logger.Warn("analyze-form failed", slog.Int("status", status), slog.String("message", message))
		return c.Status(status).JSON(domain.ErrorResponse{Error: message})
	}

	return c.Status(http.StatusOK).JSON(result)
}

// VerifyDocument handles POST /api/verify-document.
func (h *Handlers) VerifyDocument(c *fiber.Ctx) error {
	var req domain.VerifyDocumentRequest
	if err := json.Unmarshal(c.Body(), &req); err != nil {
		return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
			Error: "Invalid JSON request body.",
		})
	}

	ctx, cancel := context.WithTimeout(c.UserContext(), h.requestTimeout)
	defer cancel()

	result, err := h.verify.Verify(ctx, req)
	if err != nil {
		status, message := domain.FormatGeminiAPIError(err)
		h.logger.Warn("verify-document failed", slog.Int("status", status), slog.String("message", message))
		return c.Status(status).JSON(domain.ErrorResponse{Error: message})
	}

	return c.Status(http.StatusOK).JSON(result)
}

// AskHelper handles POST /api/ask-helper.
func (h *Handlers) AskHelper(c *fiber.Ctx) error {
	if rawLen := c.Get(fiber.HeaderContentLength); rawLen != "" {
		if cl, err := strconv.Atoi(rawLen); err == nil && cl > h.maxAskHelperBytes {
			return c.Status(http.StatusRequestEntityTooLarge).JSON(domain.ErrorResponse{
				Error: "The uploaded form is too large. Please choose a file under 10 MB.",
			})
		}
	}
	if len(c.Body()) > h.maxAskHelperBytes {
		return c.Status(http.StatusRequestEntityTooLarge).JSON(domain.ErrorResponse{
			Error: "The uploaded form is too large. Please choose a file under 10 MB.",
		})
	}

	var req domain.AskHelperRequest
	if err := json.Unmarshal(c.Body(), &req); err != nil {
		var typeErr *json.UnmarshalTypeError
		if errors.As(err, &typeErr) {
			switch typeErr.Field {
			case "completedFormReview":
				return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
					Error: "The previous form review is invalid. Please upload the form again.",
				})
			case "completedForm", "completedForm.fileData", "completedForm.mimeType":
				return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
					Error: "Please upload a valid completed form file.",
				})
			}
		}
		return c.Status(http.StatusBadRequest).JSON(domain.ErrorResponse{
			Error: "Invalid JSON request body.",
		})
	}

	ctx, cancel := context.WithTimeout(c.UserContext(), h.requestTimeout)
	defer cancel()

	result, err := h.helper.Ask(ctx, req)
	if err != nil {
		status, message := domain.FormatGeminiAPIError(err)
		rawDetail := err.Error()
		if len(rawDetail) > 300 {
			rawDetail = rawDetail[:300]
		}
		h.logger.Warn("ask-helper failed",
			slog.Int("status", status),
			slog.String("message", message),
			slog.String("raw", rawDetail),
		)
		return c.Status(status).JSON(domain.ErrorResponse{Error: message})
	}

	return c.Status(http.StatusOK).JSON(result)
}
