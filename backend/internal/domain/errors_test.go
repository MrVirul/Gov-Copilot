package domain

import (
	"errors"
	"net/http"
	"testing"

	"github.com/virul/gov-copilot/internal/config"
)

func TestFormatGeminiAPIError(t *testing.T) {
	tests := []struct {
		name       string
		err        error
		wantStatus int
		wantMsg    string
	}{
		{
			name:       "domain bad request",
			err:        NewBadRequest("custom validation error"),
			wantStatus: http.StatusBadRequest,
			wantMsg:    "custom validation error",
		},
		{
			name:       "missing api key",
			err:        config.ErrMissingGeminiAPIKey,
			wantStatus: http.StatusInternalServerError,
			wantMsg:    config.ErrMissingGeminiAPIKey.Error(),
		},
		{
			name:       "invalid api key 403",
			err:        errors.New("API_KEY_INVALID"),
			wantStatus: http.StatusForbidden,
			wantMsg:    "The configured Gemini API key was rejected. Please verify GEMINI_API_KEY in the root .env file.",
		},
		{
			name:       "rate limit 429",
			err:        errors.New("429 RESOURCE_EXHAUSTED"),
			wantStatus: http.StatusTooManyRequests,
			wantMsg:    "Gemini API rate limit reached. Please wait a few seconds and try again.",
		},
		{
			name:       "high demand 503",
			err:        errors.New("503 Service UNAVAILABLE"),
			wantStatus: http.StatusServiceUnavailable,
			wantMsg:    "Gemini is experiencing temporary high demand right now. Please retry in a few seconds.",
		},
		{
			name:       "bad file format 400",
			err:        errors.New("400 INVALID_ARGUMENT"),
			wantStatus: http.StatusBadRequest,
			wantMsg:    "Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file.",
		},
		{
			name:       "unknown error fallback",
			err:        errors.New("unexpected upstream crash"),
			wantStatus: http.StatusInternalServerError,
			wantMsg:    "Something went wrong while analyzing with Gemini. Please try again in a moment.",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			status, msg := FormatGeminiAPIError(tc.err)
			if status != tc.wantStatus || msg != tc.wantMsg {
				t.Fatalf("FormatGeminiAPIError(%v) = (%d, %q), want (%d, %q)", tc.err, status, msg, tc.wantStatus, tc.wantMsg)
			}
		})
	}
}
