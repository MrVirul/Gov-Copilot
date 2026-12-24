package web

import (
	"encoding/json"
	"html/template"
	"strings"

	"github.com/virul/gov-copilot/internal/domain"
)

// Slide represents one hero carousel slide with localized captions.
type Slide struct {
	ID       string                         `json:"id"`
	Src      string                         `json:"src"`
	Tag      map[domain.LanguageCode]string `json:"tag"`
	Title    map[domain.LanguageCode]string `json:"title"`
	Subtitle map[domain.LanguageCode]string `json:"subtitle"`
}

// SlideView is a slide flattened for the active language.
type SlideView struct {
	ID       string
	Src      string
	Tag      string
	Title    string
	Subtitle string
}

// PresetView is a preset flattened for the active language.
type PresetView struct {
	ID                   domain.FormPresetID
	Code                 string
	Title                string
	Department           string
	ShortDescription     string
	OfficialResourceURL  string
	OfficialResourceType string
	SuggestedQuestions   []string
}

// ImportantLink is a static official link shown below the presets.
type ImportantLink struct {
	Title string
	Desc  string
	Href  string
}

// PageData is the template model for the server-rendered home page.
type PageData struct {
	Lang           domain.LanguageCode
	Copy           Copy
	Local          LocalCopy
	Presets        []PresetView
	LangOptions    []domain.LanguageOption
	Slides         []SlideView
	ImportantLinks []ImportantLink
	Bootstrap      template.JS
}

// T returns the localized copy string for key.
func (p PageData) T(key string) string {
	return p.Copy[key]
}

// PillarIcons lists the Lucide icon names for the three upload pillars.
func (p PageData) PillarIcons() []string {
	return []string{"sparkles", "scan-line", "printer"}
}

// SlidesData contains the four Sri Lankan Government highlights slides.
func SlidesData() []Slide {
	return []Slide{
		{
			ID:  "parliament",
			Src: "/static/slides/slide-parliament.jpg",
			Tag: map[domain.LanguageCode]string{
				domain.LangEnglish: "National Legislature",
				domain.LangSinhala: "ශ්‍රී ලංකා පාර්ලිමේන්තුව",
				domain.LangTamil:   "இலங்கை பாராளுமன்றம்",
			},
			Title: map[domain.LanguageCode]string{
				domain.LangEnglish: "Parliament of Sri Lanka — Sri Jayawardenepura Kotte",
				domain.LangSinhala: "ශ්‍රී ලංකා පාර්ලිමේන්තුව — ශ්‍රී ජයවර්ධනපුර කෝට්ටේ",
				domain.LangTamil:   "இலங்கை பாராளுமன்றம் — ஸ்ரீ ஜயவர்தனபுர கோட்டை",
			},
			Subtitle: map[domain.LanguageCode]string{
				domain.LangEnglish: "Citizen-focused public services, national legislation, and official government guidance.",
				domain.LangSinhala: "පුරවැසි කේන්ද්‍රීය රාජ්‍ය සේවා සහ නිල රජයේ මාර්ගෝපදේශ.",
				domain.LangTamil:   "குடிமக்கள் மைய அரசு சேவைகள் மற்றும் அதிகாரப்பூர்வ வழிகாட்டுதல்.",
			},
		},
		{
			ID:  "secretariat",
			Src: "/static/slides/slide-secretariat.jpg",
			Tag: map[domain.LanguageCode]string{
				domain.LangEnglish: "Executive Administration",
				domain.LangSinhala: "ජනාධිපති ලේකම් කාර්යාලය",
				domain.LangTamil:   "ஜனாதிபதி செயலகம்",
			},
			Title: map[domain.LanguageCode]string{
				domain.LangEnglish: "Presidential Secretariat — Galle Face, Colombo",
				domain.LangSinhala: "ජනාධිපති ලේකම් කාර්යාලය — ගාලු මුවදොර, කොළඹ",
				domain.LangTamil:   "ஜனாதிபதி செயலகம் — காலி முகத்திடல், கொழும்பு",
			},
			Subtitle: map[domain.LanguageCode]string{
				domain.LangEnglish: "Connecting ministries, departments, and provincial offices across Sri Lanka.",
				domain.LangSinhala: "දිවයින පුරා අමාත්‍යාංශ, දෙපාර්තමේන්තු සහ පළාත් කාර්යාල සම්බන්ධ කරමින්.",
				domain.LangTamil:   "இலங்கை முழுவதும் உள்ள அமைச்சுகள், திணைக்களங்கள் மற்றும் மாகாண அலுவலகங்களை இணைக்கிறது.",
			},
		},
		{
			ID:  "digital-service",
			Src: "/static/slides/slide-digital-service.jpg",
			Tag: map[domain.LanguageCode]string{
				domain.LangEnglish: "e-Government Services",
				domain.LangSinhala: "ඩිජිටල් රාජ්‍ය සේවා",
				domain.LangTamil:   "டிஜிட்டல் அரசு சேவைகள்",
			},
			Title: map[domain.LanguageCode]string{
				domain.LangEnglish: "Smart Citizen Service Counters & Document Verification",
				domain.LangSinhala: "ස්මාර්ට් පුරවැසි සේවා සහ ලියකියවිලි පරීක්ෂාව",
				domain.LangTamil:   "ஸ்மார்ட் குடிமக்கள் சேவை மற்றும் ஆவணச் சரிபார்ப்பு",
			},
			Subtitle: map[domain.LanguageCode]string{
				domain.LangEnglish: "Prepare accurate applications and supporting documents before visiting your government office.",
				domain.LangSinhala: "රජයේ කාර්යාලයට යාමට පෙර නිවැරදි අයදුම්පත් සහ ලියකියවිලි සූදානම් කරගන්න.",
				domain.LangTamil:   "அரசு அலுவலகத்திற்குச் செல்லும் முன் சரியான விண்ணப்பங்களையும் ஆவணங்களையும் தயாரிக்கவும்.",
			},
		},
		{
			ID:  "independence",
			Src: "/static/slides/slide-independence.jpg",
			Tag: map[domain.LanguageCode]string{
				domain.LangEnglish: "Civic Heritage",
				domain.LangSinhala: "ජාතික උරුමය",
				domain.LangTamil:   "தேசிய பாரம்பரியம்",
			},
			Title: map[domain.LanguageCode]string{
				domain.LangEnglish: "Independence Memorial Hall — Cinnamon Gardens, Colombo",
				domain.LangSinhala: "නිදහස් අනුස්මරණ ශාලාව — කුරුඳුවත්ත, කොළඹ",
				domain.LangTamil:   "சுதந்திர நினைவு மண்டபம் — கறுவாத்தோட்டம், கொழும்பு",
			},
			Subtitle: map[domain.LanguageCode]string{
				domain.LangEnglish: "Transparent, accessible trilingual public information in English, Sinhala, and Tamil.",
				domain.LangSinhala: "ඉංග්‍රීසි, සිංහල සහ දෙමළ භාෂාවලින් විනිවිද පෙනෙන රාජ්‍ය තොරතුරු.",
				domain.LangTamil:   "ஆங்கிலம், சிங்களம் மற்றும் தமிழில் வெளிப்படையான பொதுத் தகவல்கள்.",
			},
		},
	}
}

// ImportantLinksData lists static official links under the presets.
func ImportantLinksData() []ImportantLink {
	return []ImportantLink{
		{Title: "GOV.LK National Portal", Desc: "Official electronic information & eServices gateway of Sri Lanka", Href: "https://www.gov.lk/"},
		{Title: "Dept. of Immigration", Desc: "Passports, visas, dual citizenship & travel documents", Href: "https://www.immigration.gov.lk/"},
		{Title: "Registration of Persons", Desc: "National Identity Card (NIC) applications & renewals", Href: "https://drp.gov.lk/"},
		{Title: "GIC - 1919", Desc: "Government Information Center hotline & citizen services", Href: "https://www.gic.gov.lk/"},
		{Title: "Parliament of Sri Lanka", Desc: "Acts, gazettes, and legislative directory of Sri Lanka", Href: "https://www.parliament.lk/"},
	}
}

// BuildPageData assembles the server-rendered page model for lang.
func BuildPageData(lang domain.LanguageCode) PageData {
	if lang != domain.LangSinhala && lang != domain.LangTamil {
		lang = domain.LangEnglish
	}
	copies := AllCopy()
	locals := AllLocalCopy()
	copyMap := copies[lang]
	local := locals[lang]

	presets := make([]PresetView, 0, len(domain.FormPresets))
	for _, p := range domain.FormPresets {
		loc := p.Localized[lang]
		if loc.Title == "" {
			loc = p.Localized[domain.LangEnglish]
		}
		presets = append(presets, PresetView{
			ID:                   p.ID,
			Code:                 p.Code,
			Title:                loc.Title,
			Department:           loc.Department,
			ShortDescription:     loc.ShortDescription,
			OfficialResourceURL:  p.OfficialResourceURL,
			OfficialResourceType: p.OfficialResourceType,
			SuggestedQuestions:   p.SuggestedQuestions[lang],
		})
	}

	slideViews := make([]SlideView, 0, len(SlidesData()))
	for _, s := range SlidesData() {
		slideViews = append(slideViews, SlideView{
			ID:       s.ID,
			Src:      s.Src,
			Tag:      s.Tag[lang],
			Title:    s.Title[lang],
			Subtitle: s.Subtitle[lang],
		})
	}

	bootstrap := map[string]any{
		"lang":               lang,
		"copy":               copies,
		"local":              locals,
		"presets":            presetsBootstrap(),
		"langOptions":        domain.LanguageOptions,
		"slides":             SlidesData(),
		"defaultSuggestions": DefaultSuggestions(),
		"icons":              IconPaths,
		"importantLinks":     ImportantLinksData(),
	}
	raw, _ := json.Marshal(bootstrap)
	// Prevent a literal </script> sequence from terminating the inline JSON island.
	safeJSON := strings.ReplaceAll(string(raw), "</", "<\\/")

	return PageData{
		Lang:           lang,
		Copy:           copyMap,
		Local:          local,
		Presets:        presets,
		LangOptions:    domain.LanguageOptions,
		Slides:         slideViews,
		ImportantLinks: ImportantLinksData(),
		Bootstrap:      template.JS(safeJSON),
	}
}

type bootstrapPreset struct {
	ID                   domain.FormPresetID                                `json:"id"`
	Code                 string                                             `json:"code"`
	Title                string                                             `json:"title"`
	Department           string                                             `json:"department"`
	ShortDescription     string                                             `json:"shortDescription"`
	Localized            map[domain.LanguageCode]domain.FormPresetLocalized `json:"localized"`
	OfficialResourceURL  string                                             `json:"officialResourceUrl"`
	OfficialResourceType string                                             `json:"officialResourceType"`
	SuggestedQuestions   map[domain.LanguageCode][]string                   `json:"suggestedQuestions"`
}

func presetsBootstrap() []bootstrapPreset {
	out := make([]bootstrapPreset, 0, len(domain.FormPresets))
	for _, p := range domain.FormPresets {
		out = append(out, bootstrapPreset{
			ID:                   p.ID,
			Code:                 p.Code,
			Title:                p.Title,
			Department:           p.Department,
			ShortDescription:     p.ShortDescription,
			Localized:            p.Localized,
			OfficialResourceURL:  p.OfficialResourceURL,
			OfficialResourceType: p.OfficialResourceType,
			SuggestedQuestions:   p.SuggestedQuestions,
		})
	}
	return out
}

// resolveLangOption is used by templates to show the speech language.
func resolveLangOption(lang domain.LanguageCode) domain.LanguageOption {
	return domain.ResolveLanguageOption(lang)
}
