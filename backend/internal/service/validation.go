package service

import (
	"encoding/base64"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/virul/gov-copilot/internal/domain"
)

var (
	allowedMimeTypes = map[string]struct{}{
		"image/jpeg":      {},
		"image/jpg":       {},
		"image/png":       {},
		"image/webp":      {},
		"application/pdf": {},
	}

	govLkWordRe = regexp.MustCompile(`(?i)(?:^|[\s/(@.-])gov\.lk(?:$|[\s/)?#:-])`)
	strictB64Re = regexp.MustCompile(`^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$`)
)

// IsAllowedMimeType reports whether mimeType is one of the accepted upload formats.
func IsAllowedMimeType(mimeType string) bool {
	_, ok := allowedMimeTypes[mimeType]
	return ok
}

// IsValidOODMode reports whether mode is a recognized OOD validation mode.
func IsValidOODMode(mode domain.OodValidationMode) bool {
	return mode == domain.ModeGovForm || mode == domain.ModeSupportingDoc
}

// ValidateAndDecodeBase64 validates standard base64 strictly (matching TS regex) and returns decoded bytes.
func ValidateAndDecodeBase64(data string) ([]byte, bool) {
	if data == "" || len(data)%4 != 0 || !strictB64Re.MatchString(data) {
		return nil, false
	}
	decoded, err := base64.StdEncoding.DecodeString(data)
	if err != nil {
		return nil, false
	}
	return decoded, true
}

// DecodeBase64Flexible decodes base64 uploaded file data (accepting standard base64 with or without whitespace).
func DecodeBase64Flexible(data string) ([]byte, error) {
	cleaned := strings.TrimSpace(data)
	decoded, err := base64.StdEncoding.DecodeString(cleaned)
	if err == nil {
		return decoded, nil
	}
	return base64.RawStdEncoding.DecodeString(cleaned)
}

// IsOfficialSriLankanGovSource checks whether a title or URL belongs to an official Sri Lankan .gov.lk domain.
func IsOfficialSriLankanGovSource(title, rawURL string) bool {
	matchesGovLk := func(value string) bool {
		lower := strings.ToLower(value)
		return strings.Contains(lower, ".gov.lk") || govLkWordRe.MatchString(lower)
	}

	if matchesGovLk(title) || matchesGovLk(rawURL) {
		return true
	}

	parsed, err := url.Parse(rawURL)
	if err != nil {
		return false
	}
	host := strings.ToLower(parsed.Hostname())
	return host == "gov.lk" || strings.HasSuffix(host, ".gov.lk")
}

// GroundingChunk represents a single web source from Gemini Search Grounding metadata.
type GroundingChunk struct {
	URI   string
	Title string
}

// GroundingData holds normalized web sources and optional rendered search suggestions HTML.
type GroundingData struct {
	Sources               []domain.HelperSource
	SearchSuggestionsHTML *string
}

// ExtractGroundingData normalizes, deduplicates, and prioritizes official .gov.lk grounding sources.
func ExtractGroundingData(chunks []GroundingChunk, renderedSearchHTML string) GroundingData {
	seenURLs := make(map[string]struct{})
	sources := make([]domain.HelperSource, 0, len(chunks))

	for _, chunk := range chunks {
		rawURI := strings.TrimSpace(chunk.URI)
		if rawURI == "" {
			continue
		}
		parsed, err := url.Parse(rawURI)
		if err != nil {
			continue
		}
		scheme := strings.ToLower(parsed.Scheme)
		if (scheme != "http" && scheme != "https") || parsed.Host == "" {
			continue
		}

		normalizedURL := parsed.String()
		if _, exists := seenURLs[normalizedURL]; exists {
			continue
		}
		seenURLs[normalizedURL] = struct{}{}

		title := strings.TrimSpace(chunk.Title)
		if title == "" {
			title = strings.TrimPrefix(parsed.Hostname(), "www.")
		}

		sources = append(sources, domain.HelperSource{
			Title:         title,
			URL:           normalizedURL,
			IsOfficialGov: IsOfficialSriLankanGovSource(title, normalizedURL),
		})
	}

	// Surface official Sri Lankan .gov.lk portals first while preserving relative order.
	slices.SortStableFunc(sources, func(a, b domain.HelperSource) int {
		switch {
		case a.IsOfficialGov && !b.IsOfficialGov:
			return -1
		case !a.IsOfficialGov && b.IsOfficialGov:
			return 1
		default:
			return 0
		}
	})

	var htmlPtr *string
	if renderedSearchHTML != "" {
		s := renderedSearchHTML
		htmlPtr = &s
	}

	return GroundingData{
		Sources:               sources,
		SearchSuggestionsHTML: htmlPtr,
	}
}

// GetReplyLanguageInstruction determines the reply language rule based on Unicode script detection
// in the citizen's question, preserving exact parity with app/api/ask-helper/route.ts.
func GetReplyLanguageInstruction(question, fallbackInstruction string) string {
	if question == "" {
		return fallbackInstruction
	}
	for _, r := range question {
		if r >= 0x0D80 && r <= 0x0DFF {
			return "Natural, polite Sinhala script (සිංහල) matching the citizen's message. Do not switch to English or Singlish."
		}
	}
	for _, r := range question {
		if r >= 0x0B80 && r <= 0x0BFF {
			return "Natural, polite Sri Lankan Tamil script (தமிழ்) matching the citizen's message. Do not switch to English."
		}
	}
	return `Match the citizen's language: if the question is in Singlish (Sinhala written in Latin/English letters, e.g. "mata", "eka", "kohomada", "karanna", "one"), reply strictly in natural, polite Sinhala script (සිංහල) — do NOT reply in Singlish/Latin letters and do NOT switch to English. If the question is in English, reply in plain Sri Lankan English.`
}

// ClipRunes trims text to at most maxRunes Unicode runes, appending "…" if truncated.
func ClipRunes(s string, maxRunes int) string {
	if utf8.RuneCountInString(s) <= maxRunes {
		return s
	}
	runes := []rune(s)
	return string(runes[:maxRunes]) + "…"
}

// SliceHeadTail returns the first n and last n bytes of s safely without panicking on short strings.
func SliceHeadTail(s string, n int) (string, string) {
	if len(s) <= n {
		return s, s
	}
	return s[:n], s[len(s)-n:]
}
