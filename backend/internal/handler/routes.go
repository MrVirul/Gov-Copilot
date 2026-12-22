package handler

import (
	"log/slog"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/gofiber/fiber/v2/middleware/requestid"

	"github.com/virul/gov-copilot/internal/config"
)

// NewApp constructs and wires the Fiber HTTP application with middleware and routes.
func NewApp(cfg config.Config, h *Handlers, logger *slog.Logger) *fiber.App {
	bodyLimit := cfg.BodyLimitBytes
	if bodyLimit <= 0 {
		bodyLimit = config.DefaultBodyLimitBytes
	}

	app := fiber.New(fiber.Config{
		AppName:               "Gov-Copilot API (Go Fiber)",
		BodyLimit:             bodyLimit,
		ReadTimeout:           30 * time.Second,
		WriteTimeout:          75 * time.Second,
		IdleTimeout:           60 * time.Second,
		DisableStartupMessage: true,
		ErrorHandler:          NewErrorHandler(logger),
	})

	app.Use(recover.New())
	app.Use(requestid.New())
	app.Use(RequestLogger(logger))
	app.Use(cors.New(cors.Config{
		AllowOrigins: cfg.CORSAllowedOrigins,
		AllowMethods: "GET,POST,OPTIONS",
		AllowHeaders: "Origin,Content-Type,Accept,Authorization,X-Request-ID",
	}))

	app.Get("/health", h.Health)

	api := app.Group("/api")
	api.Post("/validate-ood", h.ValidateOOD)
	api.Post("/analyze-form", h.AnalyzeForm)
	api.Post("/verify-document", h.VerifyDocument)
	api.Post("/ask-helper", h.AskHelper)

	return app
}
