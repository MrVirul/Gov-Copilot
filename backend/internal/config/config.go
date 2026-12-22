package config

import (
	"bufio"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	DefaultPort                 = "8080"
	DefaultPrimaryModel         = "gemini-4-hydrogen"
	DefaultFallbackModel        = "gemini-3.5-flash-lite"
	DefaultKeyCooldown          = 60 * time.Second
	DefaultGroundingCooldown    = 10 * time.Minute
	DefaultShutdownTimeout      = 10 * time.Second
	DefaultRequestTimeout       = 60 * time.Second
	DefaultOODTimeout           = 30 * time.Second
	DefaultBodyLimitBytes       = 20 * 1024 * 1024 // 20 MB to accommodate base64-encoded 10 MB uploads
	DefaultMaxAskHelperBytes    = 14 * 1024 * 1024 // 14 MB matching original Next.js route
	DefaultMaxCompletedFormSize = 10 * 1024 * 1024 // 10 MB decoded binary limit
	placeholderKey              = "MY_GEMINI_API_KEY"
)

var (
	// ErrMissingGeminiAPIKey is returned when no valid Gemini API keys are configured.
	ErrMissingGeminiAPIKey = errors.New(
		"Gemini API key is not configured on the server. Please set GEMINI_API_KEY (or GEMINI_API_KEY_2..4) in the root .env file.",
	)

	numberedKeyEnvRe = regexp.MustCompile(`^GEMINI_API_KEY_\d+$`)
	envFileLineRe    = regexp.MustCompile(`^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$`)
	envFileKeyLineRe = regexp.MustCompile(`^(?:export\s+)?(GEMINI_API_KEYS|GEMINI_API_KEY(?:_\d+)?)\s*=\s*(.*)$`)
	inlineCommentRe  = regexp.MustCompile(`\s+#.*$`)
)

// Config holds server, runtime, and Gemini integration settings.
type Config struct {
	Port                  string
	AppURL                string
	CORSAllowedOrigins    string
	LogLevel              string
	PrimaryModel          string
	FallbackModel         string
	KeyCooldown           time.Duration
	GroundingCooldown     time.Duration
	ShutdownTimeout       time.Duration
	RequestTimeout        time.Duration
	OODTimeout            time.Duration
	BodyLimitBytes        int
	MaxAskHelperBytes     int
	MaxCompletedFormBytes int
	EnvSearchDirs         []string
	StaticKeys            []string // Optional override primarily useful in tests
}

// Load loads .env.local/.env files (without overriding existing process env vars)
// and returns a populated Config with defaults.
func Load() Config {
	cwd, err := os.Getwd()
	if err != nil {
		cwd = "."
	}

	searchDirs := []string{
		cwd,
		filepath.Clean(filepath.Join(cwd, "..")),
		filepath.Clean(filepath.Join(cwd, "..", "..")),
	}
	loadDotEnvFiles(searchDirs)

	return Config{
		Port:                  envOrDefault("PORT", DefaultPort),
		AppURL:                strings.TrimSpace(os.Getenv("APP_URL")),
		CORSAllowedOrigins:    envOrDefault("CORS_ALLOWED_ORIGINS", "*"),
		LogLevel:              envOrDefault("LOG_LEVEL", "info"),
		PrimaryModel:          envOrDefault("GEMINI_MODEL", DefaultPrimaryModel),
		FallbackModel:         envOrDefault("GEMINI_FALLBACK_MODEL", DefaultFallbackModel),
		KeyCooldown:           DefaultKeyCooldown,
		GroundingCooldown:     DefaultGroundingCooldown,
		ShutdownTimeout:       DefaultShutdownTimeout,
		RequestTimeout:        DefaultRequestTimeout,
		OODTimeout:            DefaultOODTimeout,
		BodyLimitBytes:        DefaultBodyLimitBytes,
		MaxAskHelperBytes:     DefaultMaxAskHelperBytes,
		MaxCompletedFormBytes: DefaultMaxCompletedFormSize,
		EnvSearchDirs:         searchDirs,
	}
}

// SearchGroundingEnabled reports whether Gemini Google Search Grounding is enabled.
func (c Config) SearchGroundingEnabled() bool {
	val := strings.ToLower(strings.TrimSpace(os.Getenv("ENABLE_GEMINI_SEARCH_GROUNDING")))
	return val != "false"
}

// LoadGeminiAPIKeys collects deduplicated Gemini API keys from environment variables
// and candidate .env / .env.local files, preserving discovery order.
// Calling this per request supports hot-editing .env locally just like the TS implementation.
func (c Config) LoadGeminiAPIKeys() ([]string, error) {
	if len(c.StaticKeys) > 0 {
		out := make([]string, len(c.StaticKeys))
		copy(out, c.StaticKeys)
		return out, nil
	}

	seen := make(map[string]struct{})
	var ordered []string

	add := func(raw string) {
		addCandidateKeys(raw, seen, &ordered)
	}

	add(os.Getenv("GEMINI_API_KEYS"))
	add(os.Getenv("GEMINI_API_KEY"))

	// Collect numbered env vars (GEMINI_API_KEY_1 .. GEMINI_API_KEY_N) in deterministic numeric order.
	type numberedEnv struct {
		num int
		val string
	}
	var numbered []numberedEnv
	for _, entry := range os.Environ() {
		name, val, ok := strings.Cut(entry, "=")
		if !ok || !numberedKeyEnvRe.MatchString(name) {
			continue
		}
		numStr := strings.TrimPrefix(name, "GEMINI_API_KEY_")
		n, err := strconv.Atoi(numStr)
		if err != nil {
			continue
		}
		numbered = append(numbered, numberedEnv{num: n, val: val})
	}
	sort.Slice(numbered, func(i, j int) bool {
		return numbered[i].num < numbered[j].num
	})
	for _, item := range numbered {
		add(item.val)
	}

	// Merge any keys defined in root .env.local / .env files.
	for _, fileKey := range readGeminiAPIKeysFromEnvFiles(c.EnvSearchDirs) {
		if _, exists := seen[fileKey]; !exists {
			seen[fileKey] = struct{}{}
			ordered = append(ordered, fileKey)
		}
	}

	if len(ordered) == 0 {
		return nil, ErrMissingGeminiAPIKey
	}

	return ordered, nil
}

func envOrDefault(name, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(name)); v != "" {
		return v
	}
	return fallback
}

func parseEnvValue(rawValue string) string {
	trimmed := strings.TrimSpace(rawValue)
	if len(trimmed) >= 2 &&
		((strings.HasPrefix(trimmed, `"`) && strings.HasSuffix(trimmed, `"`)) ||
			(strings.HasPrefix(trimmed, "'") && strings.HasSuffix(trimmed, "'"))) {
		return strings.TrimSpace(trimmed[1 : len(trimmed)-1])
	}
	return strings.TrimSpace(inlineCommentRe.ReplaceAllString(trimmed, ""))
}

func addCandidateKeys(raw string, seen map[string]struct{}, ordered *[]string) {
	if raw == "" {
		return
	}
	for _, part := range strings.Split(raw, ",") {
		cleaned := parseEnvValue(part)
		if cleaned == "" || cleaned == placeholderKey || strings.HasPrefix(cleaned, "MY_GEMINI_") {
			continue
		}
		if _, exists := seen[cleaned]; !exists {
			seen[cleaned] = struct{}{}
			*ordered = append(*ordered, cleaned)
		}
	}
}

func candidateEnvPaths(dirs []string) []string {
	var paths []string
	seenPaths := make(map[string]struct{})
	for _, dir := range dirs {
		for _, filename := range []string{".env.local", ".env"} {
			p := filepath.Join(dir, filename)
			if _, ok := seenPaths[p]; ok {
				continue
			}
			seenPaths[p] = struct{}{}
			paths = append(paths, p)
		}
	}
	return paths
}

// loadDotEnvFiles populates unset environment variables from .env.local and .env files
// in search order so backend/.env settings (PORT, LOG_LEVEL, GEMINI_API_KEY, etc.) apply automatically.
func loadDotEnvFiles(dirs []string) {
	for _, envPath := range candidateEnvPaths(dirs) {
		f, err := os.Open(envPath)
		if err != nil {
			continue
		}
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			matches := envFileLineRe.FindStringSubmatch(line)
			if len(matches) != 3 {
				continue
			}
			name := matches[1]
			if _, exists := os.LookupEnv(name); exists {
				continue
			}
			_ = os.Setenv(name, parseEnvValue(matches[2]))
		}
		_ = f.Close()
	}
}

func readGeminiAPIKeysFromEnvFiles(dirs []string) []string {
	seen := make(map[string]struct{})
	var ordered []string

	for _, envPath := range candidateEnvPaths(dirs) {
		f, err := os.Open(envPath)
		if err != nil {
			continue
		}
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			matches := envFileKeyLineRe.FindStringSubmatch(line)
			if len(matches) == 3 {
				addCandidateKeys(parseEnvValue(matches[2]), seen, &ordered)
			}
		}
		_ = f.Close()
	}

	return ordered
}
