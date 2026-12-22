package domain

import (
	"errors"
	"net/http"
	"strings"

	"github.com/virul/gov-copilot/internal/config"
)

// APIError is a typed domain error that maps cleanly to an HTTP status code and user-safe message.
type APIError struct {
	Status  int
	Message string
	Err     error
}

func (e *APIError) Error() string {
	if e.Err != nil {
		return e.Message + ": " + e.Err.Error()
	}
	return e.Message
}

func (e *APIError) Unwrap() error {
	return e.Err
}

// NewBadRequest creates a 400 APIError.
func NewBadRequest(message string) *APIError {
	return &APIError{Status: http.StatusBadRequest, Message: message}
}

// NewPayloadTooLarge creates a 413 APIError.
func NewPayloadTooLarge(message string) *APIError {
	return &APIError{Status: http.StatusRequestEntityTooLarge, Message: message}
}

// FormatGeminiAPIError maps internal/upstream errors to user-friendly HTTP status codes and messages,
// preserving exact behavior from lib/gemini.ts formatGeminiApiError.
func FormatGeminiAPIError(err error) (int, string) {
	if err == nil {
		return http.StatusOK, ""
	}

	var apiErr *APIError
	if errors.As(err, &apiErr) {
		return apiErr.Status, apiErr.Message
	}

	if errors.Is(err, config.ErrMissingGeminiAPIKey) {
		return http.StatusInternalServerError, config.ErrMissingGeminiAPIKey.Error()
	}

	lower := strings.ToLower(err.Error())

	if strings.Contains(lower, "api_key_invalid") ||
		strings.Contains(lower, "permission_denied") ||
		strings.Contains(lower, "403") ||
		strings.Contains(lower, "401") {
		return http.StatusForbidden,
			"The configured Gemini API key was rejected. Please verify GEMINI_API_KEY in the root .env file."
	}

	if strings.Contains(lower, "resource_exhausted") ||
		strings.Contains(lower, "429") ||
		strings.Contains(lower, "quota") {
		return http.StatusTooManyRequests,
			"Gemini API rate limit reached. Please wait a few seconds and try again."
	}

	if strings.Contains(lower, "503") ||
		strings.Contains(lower, "unavailable") ||
		strings.Contains(lower, "high demand") {
		return http.StatusServiceUnavailable,
			"Gemini is experiencing temporary high demand right now. Please retry in a few seconds."
	}

	if strings.Contains(lower, "400") ||
		strings.Contains(lower, "invalid_argument") {
		return http.StatusBadRequest,
			"Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file."
	}

	return http.StatusInternalServerError,
		"Something went wrong while analyzing with Gemini. Please try again in a moment."
}
