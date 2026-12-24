package handler

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v3"

	"github.com/virul/gov-copilot/internal/config"
	"github.com/virul/gov-copilot/internal/domain"
	"github.com/virul/gov-copilot/internal/gemini"
	"github.com/virul/gov-copilot/internal/service"
)

type mockGen struct {
	fn func(ctx context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error)
}

func (m mockGen) Generate(ctx context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
	return m.fn(ctx, req)
}

func newTestApp(t *testing.T, fn func(context.Context, gemini.GenerateRequest) (*gemini.GenerateResponse, error)) (*http.Client, func(*http.Request) (*http.Response, error)) {
	t.Helper()
	cfg := config.Config{
		CORSAllowedOrigins:    "*",
		BodyLimitBytes:        config.DefaultBodyLimitBytes,
		MaxAskHelperBytes:     1024, // compact limit for 413 handler tests
		MaxCompletedFormBytes: 512,
		RequestTimeout:        config.DefaultRequestTimeout,
		OODTimeout:            config.DefaultOODTimeout,
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	gen := mockGen{fn: fn}

	h := NewHandlers(
		service.NewOODService(gen),
		service.NewFormService(gen),
		service.NewVerifyService(gen),
		service.NewHelperService(gen, cfg.MaxCompletedFormBytes),
		cfg,
		logger,
	)
	app := NewApp(cfg, h, logger)
	return nil, func(req *http.Request) (*http.Response, error) {
		return app.Test(req, fiber.TestConfig{Timeout: 0})
	}
}

func TestHealthEndpoint(t *testing.T) {
	_, exec := newTestApp(t, nil)
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	resp, err := exec(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
}

func TestValidateOODEndpoint_Contract(t *testing.T) {
	_, exec := newTestApp(t, func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
		return &gemini.GenerateResponse{
			Text: `{"isAllowed":true,"confidence":0.92,"documentTypeDetected":"Passport Form","warningTitle":"Looks Good","warningMessage":"Valid government form."}`,
		}, nil
	})

	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantKey    string
	}{
		{
			name:       "missing required fields returns 400",
			body:       `{"mimeType":"image/png"}`,
			wantStatus: http.StatusBadRequest,
			wantKey:    `"error"`,
		},
		{
			name:       "unsupported mime type returns 400",
			body:       `{"fileData":"YWJj","mimeType":"text/plain"}`,
			wantStatus: http.StatusBadRequest,
			wantKey:    `"error"`,
		},
		{
			name:       "valid upload returns 200 contract",
			body:       `{"fileData":"YWJj","mimeType":"image/jpeg","mode":"GOV_FORM","language":"en"}`,
			wantStatus: http.StatusOK,
			wantKey:    `"isAllowed":true`,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/validate-ood", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			resp, err := exec(req)
			if err != nil {
				t.Fatalf("app.Test error: %v", err)
			}
			defer resp.Body.Close()
			raw, _ := io.ReadAll(resp.Body)

			if resp.StatusCode != tc.wantStatus {
				t.Fatalf("status = %d, want %d; body=%s", resp.StatusCode, tc.wantStatus, string(raw))
			}
			if !strings.Contains(string(raw), tc.wantKey) {
				t.Fatalf("body %s missing expected fragment %s", string(raw), tc.wantKey)
			}
		})
	}
}

func TestAnalyzeFormEndpoint_Contract(t *testing.T) {
	_, exec := newTestApp(t, func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
		return &gemini.GenerateResponse{
			Text: `{
				"formTitle": "Sri Lankan Passport Application (Form K - 35A)",
				"issuingDepartment": "Department of Immigration & Emigration",
				"plainLanguageSummary": "Summary text",
				"estimatedOfficeTime": "45-90 mins",
				"fieldsExplained": [{"fieldName":"Surname","whatToWrite":"Block letters","commonMistake":"Lowercase"}],
				"requiredDocuments": [{"id":"birth-cert","docName":"Birth Certificate","whyNeeded":"Identity","isMandatory":true}]
			}`,
		}, nil
	})

	req := httptest.NewRequest(http.MethodPost, "/api/analyze-form", strings.NewReader(`{"language":"en","presetId":"passport-k35a"}`))
	req.Header.Set("Content-Type", "application/json")
	resp, err := exec(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}

	var parsed domain.FormAnalysis
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if parsed.FormTitle == "" || len(parsed.FieldsExplained) != 1 || len(parsed.RequiredDocuments) != 1 {
		t.Fatalf("unexpected FormAnalysis payload: %+v", parsed)
	}
}

func TestVerifyDocumentEndpoint_ExplicitNullEntitiesAndEmptyWarningsArray(t *testing.T) {
	_, exec := newTestApp(t, func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
		return &gemini.GenerateResponse{
			Text: `{
				"matchedRequirementId": "birth-cert",
				"status": "VERIFIED",
				"feedback": "Clear birth certificate.",
				"observedEntities": {"observedName": "K.M. Silva", "observedAddress": null, "observedDate": null},
				"consistencyWarnings": []
			}`,
		}, nil
	})

	payload := domain.VerifyDocumentRequest{
		Language:  domain.LangEnglish,
		FormTitle: "Form K - 35A",
		RequiredDocuments: []domain.RequiredDocument{
			{ID: "birth-cert", DocName: "Birth Certificate", WhyNeeded: "Proof of birth", IsMandatory: true},
		},
		FileData: base64.StdEncoding.EncodeToString([]byte("sample")),
		MimeType: "image/png",
	}
	b, _ := json.Marshal(payload)

	req := httptest.NewRequest(http.MethodPost, "/api/verify-document", bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	resp, err := exec(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200; body=%s", resp.StatusCode, string(raw))
	}

	bodyStr := string(raw)
	for _, mustContain := range []string{
		`"observedAddress":null`,
		`"observedDate":null`,
		`"consistencyWarnings":[]`,
	} {
		if !strings.Contains(bodyStr, mustContain) {
			t.Fatalf("response JSON %s missing exact TS contract field %s", bodyStr, mustContain)
		}
	}
}

func TestAskHelperEndpoint_ContractAndSizeLimit(t *testing.T) {
	_, exec := newTestApp(t, func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
		return &gemini.GenerateResponse{
			Text: "You need your original Birth Certificate and NIC.",
			GroundingChunks: []gemini.GroundingChunk{
				{URI: "https://www.immigration.gov.lk", Title: "Immigration"},
			},
		}, nil
	})

	t.Run("text question returns sources and null searchSuggestionsHtml without reviewSummary", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/api/ask-helper", strings.NewReader(`{"question":"What do I need?","language":"en","formContext":null}`))
		req.Header.Set("Content-Type", "application/json")
		resp, err := exec(req)
		if err != nil {
			t.Fatalf("app.Test error: %v", err)
		}
		defer resp.Body.Close()
		raw, _ := io.ReadAll(resp.Body)

		if resp.StatusCode != http.StatusOK {
			t.Fatalf("status = %d, want 200; body=%s", resp.StatusCode, string(raw))
		}
		bodyStr := string(raw)
		if !strings.Contains(bodyStr, `"searchSuggestionsHtml":null`) {
			t.Fatalf("expected explicit null searchSuggestionsHtml in %s", bodyStr)
		}
		if strings.Contains(bodyStr, `"reviewSummary"`) {
			t.Fatalf("did not expect reviewSummary when no completedForm uploaded: %s", bodyStr)
		}
		if !strings.Contains(bodyStr, `"isOfficialGov":true`) {
			t.Fatalf("expected official .gov.lk source in %s", bodyStr)
		}
	})

	t.Run("oversized request payload returns 413", func(t *testing.T) {
		huge := `{"question":"` + strings.Repeat("a", 1200) + `"}`
		req := httptest.NewRequest(http.MethodPost, "/api/ask-helper", strings.NewReader(huge))
		req.Header.Set("Content-Type", "application/json")
		resp, err := exec(req)
		if err != nil {
			t.Fatalf("app.Test error: %v", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusRequestEntityTooLarge {
			t.Fatalf("status = %d, want 413", resp.StatusCode)
		}
	})
}
