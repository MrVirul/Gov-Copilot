package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/virul/gov-copilot/internal/domain"
)

// NewErrorHandler returns a Fiber v3 error handler that always emits JSON matching the API contract.
func NewErrorHandler(logger *slog.Logger) fiber.ErrorHandler {
	if logger == nil {
		logger = slog.Default()
	}

	return func(c fiber.Ctx, err error) error {
		code := http.StatusInternalServerError
		msg := "Internal server error."

		var fiberErr *fiber.Error
		if errors.As(err, &fiberErr) {
			code = fiberErr.Code
			msg = fiberErr.Message
			if code == http.StatusRequestEntityTooLarge {
				msg = "The uploaded file is too large. Please choose a smaller file."
			}
		} else {
			code, msg = domain.FormatGeminiAPIError(err)
		}

		logger.Warn("http request error",
			slog.String("method", c.Method()),
			slog.String("path", c.Path()),
			slog.Int("status", code),
			slog.String("error", err.Error()),
		)

		return c.Status(code).JSON(domain.ErrorResponse{Error: msg})
	}
}

// RequestLogger returns a Fiber v3 middleware that logs structured request metrics via log/slog.
func RequestLogger(logger *slog.Logger) fiber.Handler {
	if logger == nil {
		logger = slog.Default()
	}

	return func(c fiber.Ctx) error {
		start := time.Now()
		err := c.Next()
		latency := time.Since(start)

		status := c.Response().StatusCode()
		if err != nil {
			var fiberErr *fiber.Error
			if errors.As(err, &fiberErr) {
				status = fiberErr.Code
			}
		}

		attrs := []any{
			slog.String("method", c.Method()),
			slog.String("path", c.Path()),
			slog.Int("status", status),
			slog.Duration("latency", latency),
			slog.String("ip", c.IP()),
		}
		if reqID := requestid.FromContext(c); reqID != "" {
			attrs = append(attrs, slog.String("requestId", reqID))
		}

		if status >= 500 {
			logger.Error("http request", attrs...)
		} else if status >= 400 {
			logger.Warn("http request", attrs...)
		} else {
			logger.Info("http request", attrs...)
		}

		return err
	}
}
