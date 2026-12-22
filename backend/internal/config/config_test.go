package config

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestParseEnvValue(t *testing.T) {
	tests := []struct {
		name string
		raw  string
		want string
	}{
		{name: "double quoted", raw: ` "abc-123" `, want: "abc-123"},
		{name: "single quoted", raw: `'xyz-456'`, want: "xyz-456"},
		{name: "inline comment", raw: `key-789 # comment here`, want: "key-789"},
		{name: "plain trimmed", raw: `  plain-key  `, want: "plain-key"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := parseEnvValue(tc.raw); got != tc.want {
				t.Fatalf("parseEnvValue(%q) = %q, want %q", tc.raw, got, tc.want)
			}
		})
	}
}

func TestLoadGeminiAPIKeys_OrderDedupeAndPlaceholders(t *testing.T) {
	tmpDir := t.TempDir()
	envLocal := `
# Comment
export GEMINI_API_KEY="file-key-1"
GEMINI_API_KEY_2='file-key-2'
GEMINI_API_KEY_3=MY_GEMINI_API_KEY
GEMINI_API_KEY_4=MY_GEMINI_OTHER_PLACEHOLDER
GEMINI_API_KEYS=file-key-1, file-key-3 # inline comment
`
	if err := os.WriteFile(filepath.Join(tmpDir, ".env.local"), []byte(envLocal), 0o600); err != nil {
		t.Fatalf("write .env.local: %v", err)
	}

	t.Setenv("GEMINI_API_KEYS", "env-multi-1, env-multi-2")
	t.Setenv("GEMINI_API_KEY", "env-single")
	t.Setenv("GEMINI_API_KEY_2", "env-num-2")
	t.Setenv("GEMINI_API_KEY_1", "env-num-1")
	t.Setenv("GEMINI_API_KEY_10", "env-num-10")

	cfg := Config{
		EnvSearchDirs: []string{tmpDir},
	}
	got, err := cfg.LoadGeminiAPIKeys()
	if err != nil {
		t.Fatalf("LoadGeminiAPIKeys returned error: %v", err)
	}

	want := []string{
		"env-multi-1",
		"env-multi-2",
		"env-single",
		"env-num-1",
		"env-num-2",
		"env-num-10",
		"file-key-1",
		"file-key-2",
		"file-key-3",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("LoadGeminiAPIKeys() = %#v, want %#v", got, want)
	}
}

func TestLoadGeminiAPIKeys_MissingReturnsErr(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("GEMINI_API_KEYS", "")
	t.Setenv("GEMINI_API_KEY", "MY_GEMINI_API_KEY")

	cfg := Config{EnvSearchDirs: []string{tmpDir}}
	_, err := cfg.LoadGeminiAPIKeys()
	if err != ErrMissingGeminiAPIKey {
		t.Fatalf("expected ErrMissingGeminiAPIKey, got %v", err)
	}
}

func TestLoadDotEnvFiles_LoadsAllVarsWithoutOverridingProcessEnv(t *testing.T) {
	tmpDir := t.TempDir()
	envContent := `
PORT="9091"
LOG_LEVEL=debug # verbose logging
ENABLE_GEMINI_SEARCH_GROUNDING="false"
`
	if err := os.WriteFile(filepath.Join(tmpDir, ".env"), []byte(envContent), 0o600); err != nil {
		t.Fatalf("write .env: %v", err)
	}

	// Register cleanup via t.Setenv, then unset keys so loadDotEnvFiles populates them.
	t.Setenv("PORT", "7777") // Existing process env var must NOT be overwritten
	t.Setenv("LOG_LEVEL", "")
	t.Setenv("ENABLE_GEMINI_SEARCH_GROUNDING", "")
	_ = os.Unsetenv("LOG_LEVEL")
	_ = os.Unsetenv("ENABLE_GEMINI_SEARCH_GROUNDING")

	loadDotEnvFiles([]string{tmpDir})

	if got := os.Getenv("PORT"); got != "7777" {
		t.Fatalf("expected existing process PORT=7777 to take precedence, got %q", got)
	}
	if got := os.Getenv("LOG_LEVEL"); got != "debug" {
		t.Fatalf("expected LOG_LEVEL=debug from .env, got %q", got)
	}
	if got := os.Getenv("ENABLE_GEMINI_SEARCH_GROUNDING"); got != "false" {
		t.Fatalf("expected ENABLE_GEMINI_SEARCH_GROUNDING=false from .env, got %q", got)
	}
}
