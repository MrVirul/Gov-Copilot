package handler

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v3"
)

func TestWebRoutesSmoke(t *testing.T) {
	_, exec := newTestApp(t, nil)

	tests := []struct {
		path        string
		wantStatus  int
		wantType    string
		wantSnippet string
	}{
		{"/", http.StatusOK, "text/html", `id="step1-view"`},
		{"/?lang=si", http.StatusOK, "text/html", `<html lang="si">`},
		{"/?lang=ta", http.StatusOK, "text/html", `<html lang="ta">`},
		{"/static/app.js", http.StatusOK, "javascript", "use strict"},
		{"/static/app.css", http.StatusOK, "text/css", "[hidden]"},
		{"/static/media/04c24f78ad5a47d8-s.woff2", http.StatusOK, "font/woff2", ""},
		{"/health", http.StatusOK, "application/json", `"status"`},
	}
	for _, tc := range tests {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		resp, err := exec(req)
		if err != nil {
			t.Fatalf("%s: request error: %v", tc.path, err)
		}
		raw, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != tc.wantStatus {
			t.Errorf("%s: status = %d, want %d", tc.path, resp.StatusCode, tc.wantStatus)
		}
		if ct := resp.Header.Get("Content-Type"); !strings.Contains(ct, tc.wantType) {
			t.Errorf("%s: Content-Type = %q, want contains %q", tc.path, ct, tc.wantType)
		}
		if tc.wantSnippet != "" && !strings.Contains(string(raw), tc.wantSnippet) {
			t.Errorf("%s: body missing %q", tc.path, tc.wantSnippet)
		}
	}

	req := httptest.NewRequest(http.MethodGet, "/static/does-not-exist.js", nil)
	resp, err := exec(req)
	if err != nil {
		t.Fatalf("missing asset request error: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("missing asset status = %d, want 404", resp.StatusCode)
	}
}
