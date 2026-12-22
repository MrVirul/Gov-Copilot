package service

import (
	"context"
	"encoding/base64"
	"net/http"
	"strings"
	"sync"
	"testing"

	"golang.org/x/sync/errgroup"

	"github.com/virul/gov-copilot/internal/domain"
	"github.com/virul/gov-copilot/internal/gemini"
)

type stubGenerator struct {
	mu    sync.Mutex
	calls []gemini.GenerateRequest
	fn    func(ctx context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error)
}

func (s *stubGenerator) Generate(ctx context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
	s.mu.Lock()
	s.calls = append(s.calls, req)
	s.mu.Unlock()
	return s.fn(ctx, req)
}

func (s *stubGenerator) callCount() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.calls)
}

func TestIsOfficialSriLankanGovSource(t *testing.T) {
	tests := []struct {
		name  string
		title string
		url   string
		want  bool
	}{
		{name: "subdomain gov.lk", title: "Immigration", url: "https://www.immigration.gov.lk/forms", want: true},
		{name: "apex gov.lk", title: "Portal", url: "https://gov.lk/home", want: true},
		{name: "gov.lk in title", title: "Official gov.lk directory", url: "https://example.com/ref", want: true},
		{name: "non gov site", title: "News Site", url: "https://example.com/notgovlk", want: false},
		{name: "spoofed suffix rejected", title: "Fake", url: "https://gov.lk.evil.com/page", want: false},
		{name: "unrelated", title: "Blog", url: "https://myblog.org/passport", want: false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := IsOfficialSriLankanGovSource(tc.title, tc.url); got != tc.want {
				t.Fatalf("IsOfficialSriLankanGovSource(%q, %q) = %v, want %v", tc.title, tc.url, got, tc.want)
			}
		})
	}
}

func TestExtractGroundingData(t *testing.T) {
	chunks := []GroundingChunk{
		{URI: "https://example.com/guide", Title: "Guide"},
		{URI: "https://www.immigration.gov.lk/web/index.php", Title: "Dept of Immigration"},
		{URI: "https://www.immigration.gov.lk/web/index.php", Title: "Duplicate"},
		{URI: "javascript:alert(1)", Title: "Malicious"},
		{URI: "https://drp.gov.lk/si/index.html", Title: ""},
	}

	got := ExtractGroundingData(chunks, "<div>search</div>")
	if len(got.Sources) != 3 {
		t.Fatalf("expected 3 deduplicated valid sources, got %d: %+v", len(got.Sources), got.Sources)
	}
	if !got.Sources[0].IsOfficialGov || !got.Sources[1].IsOfficialGov || got.Sources[2].IsOfficialGov {
		t.Fatalf("expected .gov.lk sources sorted first, got %+v", got.Sources)
	}
	if got.Sources[1].Title != "drp.gov.lk" {
		t.Fatalf("expected fallback title from hostname, got %q", got.Sources[1].Title)
	}
	if got.SearchSuggestionsHTML == nil || *got.SearchSuggestionsHTML != "<div>search</div>" {
		t.Fatalf("unexpected SearchSuggestionsHTML: %v", got.SearchSuggestionsHTML)
	}
}

func TestGetReplyLanguageInstruction(t *testing.T) {
	tests := []struct {
		name     string
		question string
		wantSub  string
	}{
		{name: "empty uses fallback", question: "", wantSub: "FALLBACK"},
		{name: "sinhala unicode", question: "මේකට ග්‍රාම නිලධාරී අත්සන ඕනෙද?", wantSub: "Sinhala script (සිංහල)"},
		{name: "tamil unicode", question: "கிராம சேவகர் கையொப்பம் தேவையா?", wantSub: "Sri Lankan Tamil script"},
		{name: "english or singlish", question: "mata passport ganna kohomada?", wantSub: "Singlish"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := GetReplyLanguageInstruction(tc.question, "FALLBACK")
			if !strings.Contains(got, tc.wantSub) {
				t.Fatalf("GetReplyLanguageInstruction(%q) = %q, want substring %q", tc.question, got, tc.wantSub)
			}
		})
	}
}

func TestOODService_ValidateAndCache(t *testing.T) {
	gen := &stubGenerator{
		fn: func(_ context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
			if !req.PreferFastModel {
				t.Errorf("expected PreferFastModel=true for OOD check")
			}
			return &gemini.GenerateResponse{
				Text: `{"isAllowed":true,"confidence":1.7,"documentTypeDetected":"  ","warningTitle":"","warningMessage":""}`,
			}, nil
		},
	}

	svc := NewOODService(gen)
	b64 := base64.StdEncoding.EncodeToString([]byte("fake-image-bytes"))

	req := domain.ValidateOodRequest{
		FileData: b64,
		MimeType: "image/png",
		Language: domain.LangEnglish,
	}

	res1, err := svc.Validate(context.Background(), req)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !res1.IsAllowed || res1.Confidence != 1.0 {
		t.Fatalf("expected clamped confidence 1.0 and allowed=true, got %+v", res1)
	}
	if res1.DocumentTypeDetected != "Unrecognized Upload" || res1.WarningTitle != "Document May Not Be Supported" {
		t.Fatalf("expected fallback defaults for blank fields, got %+v", res1)
	}

	// Second identical call should hit cache.
	res2, err := svc.Validate(context.Background(), req)
	if err != nil {
		t.Fatalf("unexpected cached error: %v", err)
	}
	if res2 != res1 {
		t.Fatalf("cached result mismatch: %+v vs %+v", res2, res1)
	}
	if gen.callCount() != 1 {
		t.Fatalf("expected 1 upstream call due to caching, got %d", gen.callCount())
	}
}

func TestFormService_PresetCachingAndConcurrency(t *testing.T) {
	gen := &stubGenerator{
		fn: func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
			return &gemini.GenerateResponse{
				Text: `{"formTitle":"Form K - 35A","issuingDepartment":"Immigration","plainLanguageSummary":"Summary","estimatedOfficeTime":"1 hr","fieldsExplained":[],"requiredDocuments":[]}`,
			}, nil
		},
	}

	svc := NewFormService(gen)

	// Warm cache first
	first, err := svc.Analyze(context.Background(), domain.AnalyzeFormRequest{
		Language: domain.LangEnglish,
		PresetID: string(domain.PresetPassportK35A),
	})
	if err != nil {
		t.Fatalf("first analyze failed: %v", err)
	}
	if first.FormTitle != "Form K - 35A" {
		t.Fatalf("unexpected formTitle: %q", first.FormTitle)
	}

	// Concurrent reads against the preset cache should be race-free and serve from cache.
	g, ctx := errgroup.WithContext(context.Background())
	for range 8 {
		g.Go(func() error {
			res, err := svc.Analyze(ctx, domain.AnalyzeFormRequest{
				Language: domain.LangEnglish,
				PresetID: string(domain.PresetPassportK35A),
			})
			if err != nil {
				return err
			}
			if res.FormTitle != "Form K - 35A" {
				t.Errorf("unexpected title %q", res.FormTitle)
			}
			return nil
		})
	}
	if err := g.Wait(); err != nil {
		t.Fatalf("concurrent preset analyze failed: %v", err)
	}
	if gen.callCount() != 1 {
		t.Fatalf("expected 1 upstream call across cached concurrent reads, got %d", gen.callCount())
	}
}

func TestVerifyService_DowngradesVerifiedOnHighSeverityWarning(t *testing.T) {
	gen := &stubGenerator{
		fn: func(_ context.Context, _ gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
			return &gemini.GenerateResponse{
				Text: `{
					"matchedRequirementId": "utility-bill",
					"status": "VERIFIED",
					"feedback": "Looks clear.",
					"observedEntities": {"observedName": "A.C. Silva", "observedAddress": null, "observedDate": "2026-11-01"},
					"consistencyWarnings": [{
						"field": "NAME",
						"severity": "HIGH",
						"conflictingDocName": "NIC",
						"currentValue": "A.C. Silva",
						"previousValue": "A.B. Silva",
						"explanation": "Initial mismatch."
					}]
				}`,
			}, nil
		},
	}

	svc := NewVerifyService(gen)
	res, err := svc.Verify(context.Background(), domain.VerifyDocumentRequest{
		Language:  domain.LangEnglish,
		FormTitle: "Passport Form",
		RequiredDocuments: []domain.RequiredDocument{
			{ID: "utility-bill", DocName: "Utility Bill", WhyNeeded: "Proof of address", IsMandatory: true},
		},
		FileData: base64.StdEncoding.EncodeToString([]byte("img")),
		MimeType: "image/jpeg",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.Status != domain.StatusNeedsAttention {
		t.Fatalf("expected VERIFIED downgraded to NEEDS_ATTENTION on HIGH warning, got %q", res.Status)
	}
	if res.ObservedEntities.ObservedAddress != nil {
		t.Fatalf("expected nil observedAddress, got %v", *res.ObservedEntities.ObservedAddress)
	}
}

func TestHelperService_ValidationAndCompletedFormReview(t *testing.T) {
	gen := &stubGenerator{
		fn: func(_ context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error) {
			return &gemini.GenerateResponse{
				Text: "Please fill section 4.",
			}, nil
		},
	}

	svc := NewHelperService(gen, 16) // small 16-byte limit to test 413 cleanly

	t.Run("rejects empty question without form", func(t *testing.T) {
		_, err := svc.Ask(context.Background(), domain.AskHelperRequest{Question: "   "})
		status, _ := domain.FormatGeminiAPIError(err)
		if status != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%v)", status, err)
		}
	})

	t.Run("rejects invalid base64 completed form", func(t *testing.T) {
		_, err := svc.Ask(context.Background(), domain.AskHelperRequest{
			CompletedForm: &domain.CompletedFormInput{
				FileData: "not-valid-base64!!!",
				MimeType: "image/png",
			},
		})
		status, msg := domain.FormatGeminiAPIError(err)
		if status != http.StatusBadRequest || !strings.Contains(msg, "could not be read") {
			t.Fatalf("expected 400 base64 error, got (%d, %q)", status, msg)
		}
	})

	t.Run("rejects oversized decoded completed form with 413", func(t *testing.T) {
		big := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef_extra"))
		_, err := svc.Ask(context.Background(), domain.AskHelperRequest{
			CompletedForm: &domain.CompletedFormInput{
				FileData: big,
				MimeType: "image/png",
			},
		})
		status, _ := domain.FormatGeminiAPIError(err)
		if status != http.StatusRequestEntityTooLarge {
			t.Fatalf("expected 413, got %d (%v)", status, err)
		}
	})

	t.Run("completed form disables search grounding and returns reviewSummary", func(t *testing.T) {
		small := base64.StdEncoding.EncodeToString([]byte("small-form"))
		res, err := svc.Ask(context.Background(), domain.AskHelperRequest{
			Language: domain.LangEnglish,
			CompletedForm: &domain.CompletedFormInput{
				FileData: small,
				MimeType: "application/pdf",
			},
		})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if res.ReviewSummary != "Please fill section 4." {
			t.Fatalf("expected reviewSummary to match answer, got %q", res.ReviewSummary)
		}
		lastReq := gen.calls[len(gen.calls)-1]
		if lastReq.EnableGoogleSearch {
			t.Fatal("expected EnableGoogleSearch=false when completedForm is attached")
		}
	})
}
