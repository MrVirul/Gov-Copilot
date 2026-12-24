package web

import (
	"bytes"
	"embed"
	"html/template"
	"mime"
	"net/http"
	"path"
	"strings"

	"github.com/gofiber/fiber/v3"

	"github.com/virul/gov-copilot/internal/domain"
)

//go:embed templates/index.html static
var assets embed.FS

var pageTmpl = template.Must(template.New("index.html").Funcs(template.FuncMap{
	"icon": func(name, class string) template.HTML {
		if class == "" {
			class = "w-4 h-4"
		}
		paths, ok := IconPaths[name]
		if !ok {
			paths = IconPaths["circle"]
		}
		return template.HTML(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="` + template.HTMLEscapeString(class) + `" aria-hidden="true">` + paths + `</svg>`)
	},
	"inc": func(i int) int { return i + 1 },
}).ParseFS(assets, "templates/index.html"))

// ParseLanguage resolves a language query parameter, falling back to English.
func ParseLanguage(raw string) domain.LanguageCode {
	switch domain.LanguageCode(strings.ToLower(strings.TrimSpace(raw))) {
	case domain.LangSinhala:
		return domain.LangSinhala
	case domain.LangTamil:
		return domain.LangTamil
	default:
		return domain.LangEnglish
	}
}

// RenderIndex renders the server-side home page shell for lang.
func RenderIndex(lang domain.LanguageCode) ([]byte, error) {
	var buf bytes.Buffer
	if err := pageTmpl.ExecuteTemplate(&buf, "index.html", BuildPageData(lang)); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// Index handles GET / and renders the localized app shell.
func Index(c fiber.Ctx) error {
	lang := ParseLanguage(c.Query("lang"))
	body, err := RenderIndex(lang)
	if err != nil {
		return fiber.NewError(fiber.StatusInternalServerError, "Could not render page")
	}
	c.Set(fiber.HeaderContentType, "text/html; charset=utf-8")
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.Status(fiber.StatusOK).Send(body)
}

// Static serves embedded frontend assets under /static/*.
func Static(c fiber.Ctx) error {
	name := strings.TrimPrefix(c.Path(), "/static/")
	name = strings.TrimPrefix(path.Clean("/"+name), "/")
	if name == "" || name == "." || strings.HasPrefix(name, "..") {
		return fiber.NewError(fiber.StatusNotFound, "Not found")
	}
	data, err := assets.ReadFile("static/" + name)
	if err != nil {
		return fiber.NewError(fiber.StatusNotFound, "Not found")
	}

	ext := strings.ToLower(path.Ext(name))
	ctype := mime.TypeByExtension(ext)
	if ctype == "" {
		ctype = http.DetectContentType(data)
	}
	if strings.HasPrefix(ctype, "text/") || ext == ".svg" {
		ctype += "; charset=utf-8"
	}
	c.Set(fiber.HeaderContentType, ctype)
	c.Set(fiber.HeaderCacheControl, "public, max-age=300")
	return c.Status(fiber.StatusOK).Send(data)
}
