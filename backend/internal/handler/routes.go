package handler

import (
	"log/slog"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"
	"github.com/gofiber/fiber/v3/middleware/recover"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/virul/gov-copilot/internal/config"
	"github.com/virul/gov-copilot/internal/web"
)

// NewApp constructs and wires the Fiber v3 HTTP application with middleware and routes.
func NewApp(cfg config.Config, h *Handlers, logger *slog.Logger) *fiber.App {
	bodyLimit := cfg.BodyLimitBytes
	if bodyLimit <= 0 {
		bodyLimit = config.DefaultBodyLimitBytes
	}

	app := fiber.New(fiber.Config{
		AppName:      "Gov-Copilot API (Go Fiber v3)",
		BodyLimit:    bodyLimit,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 75 * time.Second,
		IdleTimeout:  60 * time.Second,
		ErrorHandler: NewErrorHandler(logger),
	})

	app.Use(recover.New())
	app.Use(requestid.New())
	app.Use(RequestLogger(logger))
	app.Use(cors.New(cors.Config{
		AllowOrigins: parseCSVList(cfg.CORSAllowedOrigins, []string{"*"}),
		AllowMethods: []string{fiber.MethodGet, fiber.MethodPost, fiber.MethodOptions},
		AllowHeaders: []string{
			fiber.HeaderOrigin,
			fiber.HeaderContentType,
			fiber.HeaderAccept,
			fiber.HeaderAuthorization,
			fiber.HeaderXRequestID,
		},
	}))

	app.Get("/health", h.Health)
	app.Get("/", web.Index)
	app.Get("/static/*", web.Static)

	api := app.Group("/api")
	api.Post("/validate-ood", h.ValidateOOD)
	api.Post("/analyze-form", h.AnalyzeForm)
	api.Post("/verify-document", h.VerifyDocument)
	api.Post("/ask-helper", h.AskHelper)

	return app
}

func parseCSVList(raw string, fallback []string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	if len(out) == 0 {
		return fallback
	}
	return out
}
