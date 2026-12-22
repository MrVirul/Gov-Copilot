package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"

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
	errCh := make(chan error, 1)

	go func() {
		logger.Info("starting gov-copilot fiber server",
			slog.String("addr", addr),
			slog.String("primaryModel", cfg.PrimaryModel),
			slog.String("fallbackModel", cfg.FallbackModel),
		)
		if err := app.Listen(addr); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	sigCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	select {
	case err := <-errCh:
		if err != nil {
			logger.Error("fiber server exited with error", slog.String("error", err.Error()))
			os.Exit(1)
		}
	case <-sigCtx.Done():
		logger.Info("shutdown signal received; draining active connections",
			slog.Duration("timeout", cfg.ShutdownTimeout),
		)
		shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
		defer cancel()

		if err := app.ShutdownWithContext(shutdownCtx); err != nil {
			logger.Error("graceful shutdown failed", slog.String("error", err.Error()))
			os.Exit(1)
		}
		logger.Info("gov-copilot fiber server stopped cleanly")
	}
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
