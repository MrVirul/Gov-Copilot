package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"strings"
	"syscall"

	"github.com/gofiber/fiber/v3"

	"github.com/virul/gov-copilot/internal/config"
	"github.com/virul/gov-copilot/internal/gemini"
	"github.com/virul/gov-copilot/internal/handler"
	"github.com/virul/gov-copilot/internal/service"
)

func main() {
	cfg := config.Load()
	logger := newLogger(cfg.LogLevel)
	slog.SetDefault(logger)

	geminiClient := gemini.NewResilientClient(cfg, logger)

	oodSvc := service.NewOODService(geminiClient)
	formSvc := service.NewFormService(geminiClient)
	verifySvc := service.NewVerifyService(geminiClient)
	helperSvc := service.NewHelperService(geminiClient, cfg.MaxCompletedFormBytes)

	handlers := handler.NewHandlers(oodSvc, formSvc, verifySvc, helperSvc, cfg, logger)
	app := handler.NewApp(cfg, handlers, logger)

	addr := ":" + cfg.Port
	sigCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	logger.Info("starting gov-copilot fiber v3 server",
		slog.String("addr", addr),
		slog.String("primaryModel", cfg.PrimaryModel),
		slog.String("fallbackModel", cfg.FallbackModel),
	)

	err := app.Listen(addr, fiber.ListenConfig{
		DisableStartupMessage: true,
		GracefulContext:       sigCtx,
		ShutdownTimeout:       cfg.ShutdownTimeout,
	})
	if err != nil {
		logger.Error("fiber server exited with error", slog.String("error", err.Error()))
		os.Exit(1)
	}

	logger.Info("gov-copilot fiber v3 server stopped cleanly")
}

func newLogger(levelStr string) *slog.Logger {
	var level slog.Level
	switch strings.ToLower(strings.TrimSpace(levelStr)) {
	case "debug":
		level = slog.LevelDebug
	case "warn", "warning":
		level = slog.LevelWarn
	case "error":
		level = slog.LevelError
	default:
		level = slog.LevelInfo
	}

	return slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: level,
	}))
}
