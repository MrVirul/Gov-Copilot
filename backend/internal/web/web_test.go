package web

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"regexp"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v3"

	"github.com/virul/gov-copilot/internal/domain"
)

func TestParseLanguage(t *testing.T) {
	tests := []struct {
		raw  string
		want domain.LanguageCode
	}{
		{"", domain.LangEnglish},
		{"en", domain.LangEnglish},
		{"si", domain.LangSinhala},
		{" SI ", domain.LangSinhala},
		{"ta", domain.LangTamil},
		{"TA", domain.LangTamil},
		{"fr", domain.LangEnglish},
	}
	for _, tc := range tests {
		if got := ParseLanguage(tc.raw); got != tc.want {
			t.Errorf("ParseLanguage(%q) = %q, want %q", tc.raw, got, tc.want)
		}
	}
}

func TestBuildPageDataLocalized(t *testing.T) {
	for _, lang := range []domain.LanguageCode{domain.LangEnglish, domain.LangSinhala, domain.LangTamil} {
		data := BuildPageData(lang)
		if data.Lang != lang {
			t.Fatalf("Lang = %q, want %q", data.Lang, lang)
		}
		if len(data.Copy) == 0 || len(data.Copy["heroTitle"]) == 0 {
			t.Fatalf("%s: expected non-empty copy", lang)
		}
		if data.Local.HeaderTagline == "" || data.Local.ProgressTitle == "" {
			t.Fatalf("%s: expected non-empty local copy", lang)
		}
		if len(data.Local.Stages) == 0 {
			t.Fatalf("%s: expected progress stages", lang)
		}
		if len(data.Presets) != len(domain.FormPresets) {
			t.Fatalf("%s: presets = %d, want %d", lang, len(data.Presets), len(domain.FormPresets))
		}
		for _, p := range data.Presets {
			if p.Title == "" || p.Department == "" || p.ShortDescription == "" {
				t.Fatalf("%s: incomplete preset %q", lang, p.ID)
			}
		}
		if len(data.Slides) != 4 {
			t.Fatalf("%s: slides = %d, want 4", lang, len(data.Slides))
		}
		if len(data.ImportantLinks) != 5 {
			t.Fatalf("%s: important links = %d, want 5", lang, len(data.ImportantLinks))
		}

		var boot map[string]any
		if err := json.Unmarshal([]byte(data.Bootstrap), &boot); err != nil {
			t.Fatalf("%s: bootstrap JSON invalid: %v", lang, err)
		}
		if boot["lang"] != string(lang) {
			t.Fatalf("%s: bootstrap lang = %v", lang, boot["lang"])
		}
		for _, key := range []string{"copy", "local", "presets", "langOptions", "slides", "defaultSuggestions", "icons", "importantLinks"} {
			if _, ok := boot[key]; !ok {
				t.Fatalf("%s: bootstrap missing key %q", lang, key)
			}
		}
		icons, ok := boot["icons"].(map[string]any)
		if !ok || len(icons) < 47 {
			t.Fatalf("%s: expected icon paths in bootstrap, got %d", lang, len(icons))
		}
	}
}

func TestBuildPageDataFallbackLanguage(t *testing.T) {
	data := BuildPageData(domain.LanguageCode("xx"))
	if data.Lang != domain.LangEnglish {
		t.Fatalf("Lang = %q, want en", data.Lang)
	}
}

func TestRenderIndexShell(t *testing.T) {
	for _, lang := range []domain.LanguageCode{domain.LangEnglish, domain.LangSinhala, domain.LangTamil} {
		body, err := RenderIndex(lang)
		if err != nil {
			t.Fatalf("%s: RenderIndex error: %v", lang, err)
		}
		html := string(body)
		for _, needle := range []string{
			`<html lang="` + string(lang) + `">`,
			`id="app-bootstrap"`,
			`id="step1-view"`,
			`id="step1-inputs"`,
			`id="analysis-progress"`,
			`id="form-file-input"`,
			`id="analyze-uploaded-btn"`,
			`id="presets-grid-inner"`,
			`id="important-links-grid"`,
			`id="result-view"`,
			`id="step2-container"`,
			`id="step3-container"`,
			`id="helper-drawer"`,
			`id="checklist-modal-root"`,
			`id="ood-modal"`,
			`id="toast-stack"`,
			`id="mobile-action-bar"`,
			`/static/app.css`,
			`/static/qrcodegen.js`,
			`/static/app.js`,
		} {
			if !strings.Contains(html, needle) {
				t.Errorf("%s: rendered HTML missing %q", lang, needle)
			}
		}

		re := regexp.MustCompile(`(?s)<script id="app-bootstrap" type="application/json">(.*?)</script>`)
		m := re.FindStringSubmatch(html)
		if m == nil {
			t.Fatalf("%s: bootstrap script not found", lang)
		}
		var boot map[string]any
		if err := json.Unmarshal([]byte(m[1]), &boot); err != nil {
			t.Fatalf("%s: embedded bootstrap JSON invalid: %v", lang, err)
		}
		if boot["lang"] != string(lang) {
			t.Fatalf("%s: embedded lang = %v", lang, boot["lang"])
		}
	}
}

func TestIndexHandler(t *testing.T) {
	app := fiber.New()
	app.Get("/", Index)

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/?lang=ta", nil), fiber.TestConfig{Timeout: 0})
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	if cc := resp.Header.Get("Cache-Control"); cc != "no-store" {
		t.Fatalf("Cache-Control = %q, want no-store", cc)
	}
	if ct := resp.Header.Get("Content-Type"); !strings.HasPrefix(ct, "text/html") {
		t.Fatalf("Content-Type = %q, want text/html", ct)
	}
}

func TestStaticHandler(t *testing.T) {
	app := fiber.New()
	app.Get("/static/*", Static)

	tests := []struct {
		path     string
		wantType string
	}{
		{"/static/app.js", "javascript"},
		{"/static/app.css", "text/css"},
		{"/static/qrcodegen.js", "javascript"},
		{"/static/sri-lanka-emblem.svg", "image/svg+xml"},
		{"/static/slides/slide-parliament.jpg", "image/jpeg"},
		{"/static/media/04c24f78ad5a47d8-s.woff2", "font/woff2"},
	}
	for _, tc := range tests {
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, tc.path, nil), fiber.TestConfig{Timeout: 0})
		if err != nil {
			t.Fatalf("%s: app.Test error: %v", tc.path, err)
		}
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Errorf("%s: status = %d, want 200", tc.path, resp.StatusCode)
		}
		ct := resp.Header.Get("Content-Type")
		if !strings.Contains(ct, tc.wantType) {
			t.Errorf("%s: Content-Type = %q, want contains %q", tc.path, ct, tc.wantType)
		}
	}

	for _, bad := range []string{"/static/missing.js", "/static/%2e%2e/web.go"} {
		u, _ := url.Parse(bad)
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, u.String(), nil), fiber.TestConfig{Timeout: 0})
		if err != nil {
			t.Fatalf("%s: app.Test error: %v", bad, err)
		}
		resp.Body.Close()
		if resp.StatusCode != http.StatusNotFound {
			t.Errorf("%s: status = %d, want 404", bad, resp.StatusCode)
		}
	}
}
