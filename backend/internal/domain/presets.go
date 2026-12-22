package domain

// FormPresetLocalized holds localized display strings for a form preset.
type FormPresetLocalized struct {
	Title            string `json:"title"`
	Department       string `json:"department"`
	ShortDescription string `json:"shortDescription"`
}

// FormPreset describes a built-in Sri Lankan government form preset.
type FormPreset struct {
	ID                   FormPresetID                         `json:"id"`
	Code                 string                               `json:"code"`
	Title                string                               `json:"title"`
	Department           string                               `json:"department"`
	ShortDescription     string                               `json:"shortDescription"`
	Localized            map[LanguageCode]FormPresetLocalized `json:"localized"`
	OfficialResourceURL  string                               `json:"officialResourceUrl"`
	OfficialResourceType string                               `json:"officialResourceType"`
	TypicalFeeNote       string                               `json:"typicalFeeNote"`
	PromptContext        string                               `json:"promptContext"`
	SuggestedQuestions   map[LanguageCode][]string            `json:"suggestedQuestions"`
}

// LanguageOptions lists all supported languages and their prompt instructions.
var LanguageOptions = []LanguageOption{
	{
		Code:              LangEnglish,
		Label:             "English",
		SpeechLang:        "en-LK",
		PromptInstruction: "Clear, plain, everyday Sri Lankan English suitable for non-technical citizens.",
	},
	{
		Code:              LangSinhala,
		Label:             "සිංහල",
		SpeechLang:        "si-LK",
		PromptInstruction: "Natural, polite, easy-to-understand Sinhala script (සිංහල) that everyday Sri Lankan citizens immediately understand. Avoid overly archaic bureaucratic phrasing.",
	},
	{
		Code:              LangTamil,
		Label:             "தமிழ்",
		SpeechLang:        "ta-LK",
		PromptInstruction: "Natural, polite, easy-to-understand Sri Lankan Tamil script (தமிழ்) that everyday citizens immediately understand.",
	},
}

// ResolveLanguageOption returns the LanguageOption matching code, falling back to English.
func ResolveLanguageOption(code LanguageCode) LanguageOption {
	for _, opt := range LanguageOptions {
		if opt.Code == code {
			return opt
		}
	}
	return LanguageOptions[0]
}

// FormPresets contains the three official Sri Lankan government form presets.
var FormPresets = []FormPreset{
	{
		ID:               PresetPassportK35A,
		Code:             "Form K - 35A",
		Title:            "Sri Lankan Passport Application (Form K - 35A)",
		Department:       "Department of Immigration & Emigration",
		ShortDescription: "New or renewal Sri Lankan Ordinary Passport (All Countries / Normal or One-Day Service).",
		Localized: map[LanguageCode]FormPresetLocalized{
			LangEnglish: {
				Title:            "Sri Lankan Passport Application (Form K - 35A)",
				Department:       "Department of Immigration & Emigration",
				ShortDescription: "New or renewal Sri Lankan Ordinary Passport (All Countries / Normal or One-Day Service).",
			},
			LangSinhala: {
				Title:            "ශ්‍රී ලංකා ගමන් බලපත්‍ර අයදුම්පත (Form K - 35A)",
				Department:       "ආගමන හා විගමන දෙපාර්තමේන්තුව",
				ShortDescription: "නව ගමන් බලපත්‍රයක් හෝ අලුත් කිරීම සඳහා (සාමාන්‍ය හෝ එක්දින සේවාව).",
			},
			LangTamil: {
				Title:            "இலங்கை கடவுச்சீட்டு விண்ணப்பம் (Form K - 35A)",
				Department:       "குடிவரவு மற்றும் குடியகல்வுத் திணைக்களம்",
				ShortDescription: "புதிய அல்லது புதுப்பித்தல் சாதாரண கடவுச்சீட்டு (சாதாரண அல்லது ஒரு நாள் சேவை).",
			},
		},
		OfficialResourceURL:  "https://www.immigration.gov.lk/content/files/applications/passport_application.pdf",
		OfficialResourceType: "form",
		TypicalFeeNote:       "Battaramulla Head Office or Regional Offices",
		PromptContext: `Official Sri Lankan Government Form: Form K (35A) — Application for a Sri Lankan Passport (Department of Immigration and Emigration, Sri Lanka).
Key sections on the real form include:
1. Type of Service (Normal vs One-Day Service) and Type of Travel Document (All Countries vs Middle East / Emergency).
2. Present Travel Document Number (if renewing) & National Identity Card (NIC) Number (both old 9-digit+V/X or new 12-digit format).
3. Surname and Other Names (must match Birth Certificate & NIC exactly, in BLOCK letters, one letter per cage).
4. Permanent Address & District / Divisional Secretariat Division.
5. Date of Birth, Birth Certificate Number & Birth District, Place of Birth.
6. Profession / Occupation (requires proof/letter if claiming a titled profession like Engineer, Doctor, Attorney).
7. Dual Citizenship details (if applicable, certificate number required).
8. Studio Photo Acknowledgement Receipt (ICAO-compliant digital photo taken at an authorised studio — printed photos are no longer pasted on the form).
9. Signature of Applicant inside both signature cages (must stay strictly inside the black border boxes using black ink).
10. Attestation / Certification (for minors or special cases; adults with valid NIC generally do not need JP attestation unless details changed).
Typical required supporting documents: Original Birth Certificate + photocopy, Current National Identity Card (NIC) + photocopy, Authorised Photo Studio Acknowledgement Slip, Previous Passport (if renewing), Marriage Certificate (if adopting spouse's surname), Professional Qualification / Employment Letter (if printing profession on passport).`,
		SuggestedQuestions: map[LanguageCode][]string{
			LangEnglish: {
				"Do I need a Grama Niladhari signature for Form K - 35A?",
				"Can I paste a printed studio photo on this form?",
				"What is the difference between Normal and One-Day Service?",
			},
			LangSinhala: {
				"මේ Form K - 35A එකට ග්‍රාම නිලධාරී අත්සන අවශ්‍යද?",
				"ෆොටෝ එක ෆෝම් එකේ අලවන්න ඕනෙද?",
				"එක්දින සේවාවට අමතර ලියකියවිලි ඕනෙද?",
			},
			LangTamil: {
				"Form K - 35A க்கு கிராம சேவகர் கையொப்பம் தேவையா?",
				"புகைப்படத்தை படிவத்தில் ஒட்ட வேண்டுமா?",
				"ஒரு நாள் சேவைக்கு என்ன ஆவணங்கள் தேவை?",
			},
		},
	},
	{
		ID:               PresetNICRenewal,
		Code:             "Form D.R.P / 1 / 7 / 8",
		Title:            "National Identity Card (NIC) Renewal / Duplicate",
		Department:       "Department for Registration of Persons (DRP)",
		ShortDescription: "Replace a lost, damaged, or faded NIC, or upgrade an old 9-digit card to the 12-digit Smart NIC.",
		Localized: map[LanguageCode]FormPresetLocalized{
			LangEnglish: {
				Title:            "National Identity Card (NIC) Renewal / Duplicate",
				Department:       "Department for Registration of Persons (DRP)",
				ShortDescription: "Replace a lost, damaged, or faded NIC, or upgrade an old 9-digit card to the 12-digit Smart NIC.",
			},
			LangSinhala: {
				Title:            "ජාතික හැඳුනුම්පත අලුත් කිරීම / අනුපිටපත",
				Department:       "පුද්ගලයන් ලියාපදිංචි කිරීමේ දෙපාර්තමේන්තුව (DRP)",
				ShortDescription: "නැතිවූ හෝ හානිවූ හැඳුනුම්පතක් වෙනුවට අලුත් එකක් හෝ ස්මාර්ට් හැඳුනුම්පතක් ලබා ගැනීම.",
			},
			LangTamil: {
				Title:            "தேசிய அடையாள அட்டை (NIC) புதுப்பித்தல் / பிரதி",
				Department:       "ஆட்பதிவுத் திணைக்களம் (DRP)",
				ShortDescription: "தொலைந்த அல்லது சேதமடைந்த அடையாள அட்டையை மாற்றவும் அல்லது 12 இலக்க ஸ்மார்ட் NIC பெறவும்.",
			},
		},
		OfficialResourceURL:  "https://drp.gov.lk/si/assets/formats/application.pdf",
		OfficialResourceType: "form",
		TypicalFeeNote:       "Certified via Grama Niladhari & Divisional Secretariat",
		PromptContext: `Official Sri Lankan Government Form: Form D.R.P / 1, 7, 8 — Application for Duplicate / Renewal / Amendment of National Identity Card (Department for Registration of Persons, Sri Lanka).
Key sections on the real form include:
1. Application Category (Lost NIC Duplicate / Damaged Renewal / Name or Address Amendment / Upgrade to New Card).
2. Existing NIC Number (9-digit V/X or 12-digit number) and Date of Issue if known.
3. Full Name in Sinhala, Tamil, and English BLOCK letters (must match Birth Certificate exactly; surnames and initials properly separated).
4. Gender, Civil Status, Date of Birth, Birth Certificate Number, and District.
5. Current Permanent Residence Address, Grama Niladhari (GN) Division Name & Number, and Divisional Secretariat Division.
6. Police Complaint Certified Copy details (mandatory ONLY if the previous NIC was lost).
7. ICAO Standard Photograph Studio Slip (authorised DRP studio receipt with barcode).
8. Applicant Signature / Thumbprint in black ink.
9. Grama Niladhari Certification & Official Seal + Counter-signature by Divisional Secretary (required before submitting to DRP Battaramulla or Regional Office).
Typical required supporting documents: Original Birth Certificate (or certified extract issued within 6 months if old/damaged), Police Report certified copy (if lost) OR Damaged Old NIC (if renewing), ICAO Photo Studio Receipt, Proof of Residence (recent CEB/Water utility bill or Electoral Register extract for GN verification), Marriage Certificate (if changing name after marriage).`,
		SuggestedQuestions: map[LanguageCode][]string{
			LangEnglish: {
				"Do I need a police report if my NIC is only damaged, not lost?",
				"Does the Grama Niladhari have to sign before I visit Battaramulla?",
				"How recent should my utility bill be for address proof?",
			},
			LangSinhala: {
				"NIC එක කැඩිලා විතරක් නම් පොලිස් වාර්තාවක් ඕනෙද?",
				"බත්තරමුල්ලට යන්න කලින් ග්‍රාම නිලධාරී අත්සන ගන්න ඕනෙද?",
				"ලිපිනය තහවුරු කරන්න මොන බිල්පත්ද පිළිගන්නේ?",
			},
			LangTamil: {
				"NIC சேதமடைந்திருந்தால் பொலிஸ் அறிக்கை தேவையா?",
				"கிராம சேவகர் மற்றும் பிரதேச செயலாளர் கையொப்பம் தேவையா?",
				"முகவரி சான்றுக்கு எந்த பில்கள் ஏற்றுக்கொள்ளப்படும்?",
			},
		},
	},
	{
		ID:               PresetGramaNiladhari,
		Code:             "Form DS 04 (GN Certificate)",
		Title:            "Grama Niladhari Character / Residence Certificate",
		Department:       "Divisional Secretariat / Grama Niladhari Division",
		ShortDescription: "Official certificate confirming residence period, voter registration, and good character for jobs, banks, or visas.",
		Localized: map[LanguageCode]FormPresetLocalized{
			LangEnglish: {
				Title:            "Grama Niladhari Character / Residence Certificate",
				Department:       "Divisional Secretariat / Grama Niladhari Division",
				ShortDescription: "Official certificate confirming residence period, voter registration, and good character for jobs, banks, or visas.",
			},
			LangSinhala: {
				Title:            "ග්‍රාම නිලධාරී පදිංචි හා චරිත සහතිකය",
				Department:       "ප්‍රාදේශීය ලේකම් කාර්යාලය / ග්‍රාම නිලධාරී වසම",
				ShortDescription: "රැකියා, බැංකු හෝ වීසා කටයුතු සඳහා පදිංචිය, ඡන්ද ලියාපදිංචිය සහ චරිතය තහවුරු කිරීම.",
			},
			LangTamil: {
				Title:            "கிராம சேவகர் வசிப்பிட மற்றும் நன்னடத்தைச் சான்றிதழ்",
				Department:       "பிரதேச செயலகம் / கிராம சேவகர் பிரிவு",
				ShortDescription: "வேலை, வங்கி அல்லது விசா தேவைகளுக்கு வசிப்பிடம், வாக்காளர் பதிவு மற்றும் நன்னடத்தையை உறுதிப்படுத்தும் சான்றிதழ்.",
			},
		},
		OfficialResourceURL:  "https://moha.gov.lk/web/images/2026/Special_Notices/Sin_-_DS4_Instructions.pdf",
		OfficialResourceType: "guidance",
		TypicalFeeNote:       "Issued by local GN Office & counter-signed at Divisional Secretariat",
		PromptContext: `Official Sri Lankan Government Form: Form DS 04 — Certificate on Residence and Character Issued by Grama Niladhari (Ministry of Home Affairs / Divisional Secretariat, Sri Lanka).
Key sections on the real form include:
1. District, Divisional Secretariat Division, and Grama Niladhari Division Name & Number.
2. Applicant Full Name (matching NIC) and National Identity Card (NIC) Number.
3. Current Permanent Address and Period of Residence in the GN Division (number of years/months).
4. Whether Applicant is Registered in the Electoral Register (Voter List — Year, Polling Division, Serial Number).
5. Purpose for Which the Certificate is Requested (e.g., Employment, Bank Loan, Passport/Visa, School Admission, University).
6. Father's / Spouse's Name and Occupation, Civil Status, and Sri Lankan Citizenship by Descent or Registration.
7. Character & Criminal Record Declaration (whether known personally to the GN and free of adverse police record).
8. Grama Niladhari Signature, Date, and Official Stamp + Divisional Secretary Counter-Signature (mandatory when submitted to ministries, embassies, or state banks).
Typical required supporting documents: Original National Identity Card (NIC) + photocopy, Recent Utility Bill (CEB Electricity / NWSDB Water / Telecom) or Householder's Assessment Notice in applicant's or family name, Electoral Register (Voter List) confirmation / Grama Niladhari family registration card, Requesting Institution Letter (if requested by a bank, employer, or school), Birth Certificate (if confirming parentage or first-time registration).`,
		SuggestedQuestions: map[LanguageCode][]string{
			LangEnglish: {
				"Do I need Divisional Secretary counter-signature after the GN signs?",
				"What if my name is not on this year’s voter list?",
				"Can I use a utility bill under my parents’ name?",
			},
			LangSinhala: {
				"ග්‍රාම නිලධාරී අත්සන් කළාට පස්සේ ප්‍රාදේශීය ලේකම්ගේ අත්සන ඕනෙද?",
				"ඡන්ද නාමලේඛනයේ මගේ නම නැත්නම් මොකද කරන්නේ?",
				"දෙමාපියන්ගේ නමට තියෙන විදුලි බිලක් පාවිච්චි කරන්න පුළුවන්ද?",
			},
			LangTamil: {
				"கிராம சேவகர் கையொப்பத்திற்குப் பிறகு பிரதேச செயலாளர் மேலொப்பம் தேவையா?",
				"வாக்காளர் பட்டியலில் பெயர் இல்லையென்றால் என்ன செய்வது?",
				"பெற்றோர் பெயரில் உள்ள மின்சார பில் செல்லுபடியாகுமா?",
			},
		},
	},
}

// FindPreset looks up a form preset by its ID string.
func FindPreset(id string) (FormPreset, bool) {
	for _, p := range FormPresets {
		if string(p.ID) == id {
			return p, true
		}
	}
	return FormPreset{}, false
}
