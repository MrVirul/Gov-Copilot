import type { FormPreset, LanguageCode } from './types';

export const LANGUAGE_OPTIONS: {
  code: LanguageCode;
  label: string;
  speechLang: string;
  promptInstruction: string;
}[] = [
  {
    code: 'en',
    label: 'English',
    speechLang: 'en-LK',
    promptInstruction:
      'Clear, plain, everyday Sri Lankan English suitable for non-technical citizens.',
  },
  {
    code: 'si',
    label: 'සිංහල',
    speechLang: 'si-LK',
    promptInstruction:
      'Natural, polite, easy-to-understand Sinhala script (සිංහල) that everyday Sri Lankan citizens immediately understand. Avoid overly archaic bureaucratic phrasing.',
  },
  {
    code: 'ta',
    label: 'தமிழ்',
    speechLang: 'ta-LK',
    promptInstruction:
      'Natural, polite, easy-to-understand Sri Lankan Tamil script (தமிழ்) that everyday citizens immediately understand.',
  },
  {
    code: 'singlish',
    label: 'Singlish',
    speechLang: 'en-LK',
    promptInstruction:
      'Friendly, natural Sri Lankan Singlish (conversational Sinhala written in English letters mixed with common English terms like "NIC eka", "Grama Niladhari sign eka", "original copy eka aran yanna"). Clear, respectful, and immediately readable.',
  },
];

export const FORM_PRESETS: FormPreset[] = [
  {
    id: 'passport-k35a',
    code: 'Form K - 35A',
    title: 'Sri Lankan Passport Application (Form K - 35A)',
    department: 'Department of Immigration & Emigration',
    shortDescription:
      'New or renewal Sri Lankan Ordinary Passport (All Countries / Normal or One-Day Service).',
    typicalFeeNote: 'Battaramulla Head Office or Regional Offices',
    promptContext: `Official Sri Lankan Government Form: Form K (35A) — Application for a Sri Lankan Passport (Department of Immigration and Emigration, Sri Lanka).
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
    suggestedQuestions: {
      en: [
        'Do I need a Grama Niladhari signature for Form K - 35A?',
        'Can I paste a printed studio photo on this form?',
        'What is the difference between Normal and One-Day Service?',
      ],
      si: [
        'මේ Form K - 35A එකට ග්‍රාම නිලධාරී අත්සන අවශ්‍යද?',
        'ෆොටෝ එක ෆෝම් එකේ අලවන්න ඕනෙද?',
        'එක්දින සේවාවට අමතර ලියකියවිලි ඕනෙද?',
      ],
      ta: [
        'Form K - 35A க்கு கிராம சேவகர் கையொப்பம் தேவையா?',
        'புகைப்படத்தை படிவத்தில் ஒட்ட வேண்டுமா?',
        'ஒரு நாள் சேவைக்கு என்ன ஆவணங்கள் தேவை?',
      ],
      singlish: [
        'Mekata Grama Niladhari sign eka oneda?',
        'Studio photo eka form eke alawanna oneda?',
        'One-Day service ekata wena documents oneda?',
      ],
    },
  },
  {
    id: 'nic-renewal',
    code: 'Form D.R.P / 1 / 7 / 8',
    title: 'National Identity Card (NIC) Renewal / Duplicate',
    department: 'Department for Registration of Persons (DRP)',
    shortDescription:
      'Replace a lost, damaged, or faded NIC, or upgrade an old 9-digit card to the 12-digit Smart NIC.',
    typicalFeeNote: 'Certified via Grama Niladhari & Divisional Secretariat',
    promptContext: `Official Sri Lankan Government Form: Form D.R.P / 1, 7, 8 — Application for Duplicate / Renewal / Amendment of National Identity Card (Department for Registration of Persons, Sri Lanka).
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
    suggestedQuestions: {
      en: [
        'Do I need a police report if my NIC is only damaged, not lost?',
        'Does the Grama Niladhari have to sign before I visit Battaramulla?',
        'How recent should my utility bill be for address proof?',
      ],
      si: [
        'NIC එක කැඩිලා විතරක් නම් පොලිස් වාර්තාවක් ඕනෙද?',
        'බත්තරමුල්ලට යන්න කලින් ග්‍රාම නිලධාරී අත්සන ගන්න ඕනෙද?',
        'ලිපිනය තහවුරු කරන්න මොන බිල්පත්ද පිළිගන්නේ?',
      ],
      ta: [
        'NIC சேதமடைந்திருந்தால் பொலிஸ் அறிக்கை தேவையா?',
        'கிராம சேவகர் மற்றும் பிரதேச செயலாளர் கையொப்பம் தேவையா?',
        'முகவரி சான்றுக்கு எந்த பில்கள் ஏற்றுக்கொள்ளப்படும்?',
      ],
      singlish: [
        'NIC eka kadila witharak nam police report ekak oneda?',
        'Mekata Grama Niladhari sign eka oneda?',
        'Address proof walata mona utility bill da ganne?',
      ],
    },
  },
  {
    id: 'grama-niladhari',
    code: 'Form DS 04 (GN Certificate)',
    title: 'Grama Niladhari Character / Residence Certificate',
    department: 'Divisional Secretariat / Grama Niladhari Division',
    shortDescription:
      'Official certificate confirming residence period, voter registration, and good character for jobs, banks, or visas.',
    typicalFeeNote: 'Issued by local GN Office & counter-signed at Divisional Secretariat',
    promptContext: `Official Sri Lankan Government Form: Form DS 04 — Certificate on Residence and Character Issued by Grama Niladhari (Ministry of Home Affairs / Divisional Secretariat, Sri Lanka).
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
    suggestedQuestions: {
      en: [
        'Do I need Divisional Secretary counter-signature after the GN signs?',
        'What if my name is not on this year’s voter list?',
        'Can I use a utility bill under my parents’ name?',
      ],
      si: [
        'ග්‍රාම නිලධාරී අත්සන් කළාට පස්සේ ප්‍රාදේශීය ලේකම්ගේ අත්සන ඕනෙද?',
        'ඡන්ද නාමලේඛනයේ මගේ නම නැත්නම් මොකද කරන්නේ?',
        'දෙමාපියන්ගේ නමට තියෙන විදුලි බිලක් පාවිච්චි කරන්න පුළුවන්ද?',
      ],
      ta: [
        'கிராம சேவகர் கையொப்பத்திற்குப் பிறகு பிரதேச செயலாளர் மேலொப்பம் தேவையா?',
        'வாக்காளர் பட்டியலில் பெயர் இல்லையென்றால் என்ன செய்வது?',
        'பெற்றோர் பெயரில் உள்ள மின்சார பில் செல்லுபடியாகுமா?',
      ],
      singlish: [
        'GN sign kalata passe Divisional Secretary counter-sign ekath oneda?',
        'Voter list eke mage nama naththam mokada karanne?',
        'Ammage hari thaththage hari namata thiyena bill ekak puluwanda?',
      ],
    },
  },
];

export interface UiCopy {
  tagline: string;
  privacyNotice: string;
  askHelper: string;
  step1Label: string;
  step2Label: string;
  step3Label: string;
  heroTitle: string;
  heroSubtitle: string;
  uploadTitle: string;
  uploadHint: string;
  uploadFormats: string;
  analyzeButton: string;
  analyzingButton: string;
  presetsHeading: string;
  presetsSubheading: string;
  tryPreset: string;
  summaryHeading: string;
  readAloud: string;
  stopReading: string;
  officeTimeLabel: string;
  trickyFieldsHeading: string;
  whatToWrite: string;
  commonMistake: string;
  searchFieldsPlaceholder: string;
  verificationHeading: string;
  readinessLabel: string;
  mandatoryLabel: string;
  optionalLabel: string;
  uploadDocBtn: string;
  reuploadDocBtn: string;
  autoMatchDropTitle: string;
  autoMatchDropHint: string;
  printChecklistBtn: string;
  startOverBtn: string;
  helperTitle: string;
  helperSubtitle: string;
  helperPlaceholder: string;
  helperAttachForm: string;
  helperReviewReady: string;
  helperReviewComplete: string;
  helperRemoveForm: string;
  helperUploadDisclosure: string;
  helperReviewPrompt: string;
  voiceStart: string;
  voiceStop: string;
  statusVerified: string;
  statusAttention: string;
  statusWrong: string;
  statusPending: string;
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    tagline: 'Sri Lankan GovForm Copilot',
    privacyNotice:
      'Privacy-First: Documents are processed in-memory and never stored on a server.',
    askHelper: 'Ask Helper',
    step1Label: '01. Select or Upload Form',
    step2Label: '02. AI Form Breakdown',
    step3Label: '03. Verify Documents & Checklist',
    heroTitle: 'Understand any Sri Lankan government form before you visit the office.',
    heroSubtitle:
      'Upload a photo or PDF of your form—or pick a common application—to get plain-language field instructions, check supporting documents, and avoid wasted trips.',
    uploadTitle: 'Upload your government form',
    uploadHint: 'Drag and drop a form photo or PDF here, or browse from your device.',
    uploadFormats: 'Supports JPG, PNG, WebP, or PDF (max 10 MB)',
    analyzeButton: 'Analyze Form with AI',
    analyzingButton: 'Analyzing form…',
    presetsHeading: 'Or test instantly with a common form',
    presetsSubheading: 'One-click Sri Lankan government form presets',
    tryPreset: 'Analyze preset',
    summaryHeading: 'Plain-Language Overview',
    readAloud: 'Read Aloud',
    stopReading: 'Stop Reading',
    officeTimeLabel: 'Est. Office Time',
    trickyFieldsHeading: 'Tricky Fields Explained',
    whatToWrite: 'What to write',
    commonMistake: 'Common mistake to avoid',
    searchFieldsPlaceholder: 'Filter fields by keyword…',
    verificationHeading: 'Supporting Document Readiness Checker',
    readinessLabel: 'Trip Readiness Score',
    mandatoryLabel: 'Mandatory',
    optionalLabel: 'Optional / If Applicable',
    uploadDocBtn: 'Verify Photo',
    reuploadDocBtn: 'Replace Photo',
    autoMatchDropTitle: 'Drop any supporting document photo here',
    autoMatchDropHint:
      'Upload a birth certificate, utility bill, NIC, or studio receipt — AI automatically matches and checks it.',
    printChecklistBtn: 'Office Visit Checklist',
    startOverBtn: 'Switch Form',
    helperTitle: 'Quick Form Helper',
    helperSubtitle: 'Ask in English, Sinhala, Tamil, or Singlish — by text or voice.',
    helperPlaceholder: 'Ask e.g. "Mekata Grama Niladhari sign eka oneda?"',
    helperAttachForm: 'Attach a completed form to review',
    helperReviewReady: 'Ready to review',
    helperReviewComplete: 'Review complete — ask a follow-up',
    helperRemoveForm: 'Remove attached form',
    helperUploadDisclosure:
      'Attached forms are sent to Google Gemini for review and are not saved by RajaSeva. Upload only if you are comfortable sharing the document.',
    helperReviewPrompt:
      'Review my completed form and tell me what appears missing or needs correction.',
    voiceStart: 'Speak question',
    voiceStop: 'Stop listening',
    statusVerified: 'Verified',
    statusAttention: 'Needs Attention',
    statusWrong: 'Wrong Document',
    statusPending: 'Pending Check',
  },
  si: {
    tagline: 'ශ්‍රී ලංකා රාජ්‍ය පෝරම සහායක',
    privacyNotice:
      'පෞද්ගලිකත්වය සුරකී: ඔබගේ ලියකියවිලි මතකයේ පමණක් පරීක්ෂා කෙරෙන අතර සර්වරයක ගබඩා නොකෙරේ.',
    askHelper: 'ප්‍රශ්න අසන්න',
    step1Label: '01. පෝරමය තෝරන්න',
    step2Label: '02. සරල පැහැදිලි කිරීම',
    step3Label: '03. ලියකියවිලි පරීක්ෂාව',
    heroTitle: 'රජයේ කාර්යාලයට යන්න කලින් ඕනෑම පෝරමයක් පැහැදිලිව තේරුම් ගන්න.',
    heroSubtitle:
      'පෝරමයේ ඡායාරූපයක් හෝ PDF එකක් අප්ලෝඩ් කරන්න—නැත්නම් පහත ජනප්‍රිය පෝරමයකින් තෝරාගෙන අවශ්‍ය ලියකියවිලි කල්තියා පරීක්ෂා කරගන්න.',
    uploadTitle: 'ඔබගේ රජයේ පෝරමය අප්ලෝඩ් කරන්න',
    uploadHint: 'පෝරමයේ ඡායාරූපයක් හෝ PDF ගොනුවක් මෙතැනට දමන්න, නැත්නම් තෝරන්න.',
    uploadFormats: 'JPG, PNG, WebP හෝ PDF (උපරිම 10 MB)',
    analyzeButton: 'AI මගින් පරීක්ෂා කරන්න',
    analyzingButton: 'පෝරමය විශ්ලේෂණය වෙමින්…',
    presetsHeading: 'නැත්නම් ජනප්‍රිය පෝරමයකින් පටන් ගන්න',
    presetsSubheading: 'එක් ක්ලික් කිරීමකින් පරීක්ෂා කළ හැකි රජයේ පෝරම',
    tryPreset: 'පරීක්ෂා කරන්න',
    summaryHeading: 'සරල හැඳින්වීම',
    readAloud: 'ශබ්ද නගා කියවන්න',
    stopReading: 'නවත්වන්න',
    officeTimeLabel: 'ඇස්තමේන්තු කාලය',
    trickyFieldsHeading: 'පිරවිය යුතු වැදගත් කොටස්',
    whatToWrite: 'ලිවිය යුතු දේ',
    commonMistake: 'වළක්වා ගත යුතු සුලබ වැරැද්ද',
    searchFieldsPlaceholder: 'කොටස් සොයන්න…',
    verificationHeading: 'අමතර ලියකියවිලි සූදානම්දැයි පරීක්ෂා කරන්න',
    readinessLabel: 'ගමනට සූදානම් ලකුණු',
    mandatoryLabel: 'අනිවාර්යයි',
    optionalLabel: 'අදාළ නම් පමණි',
    uploadDocBtn: 'ඡායාරූපය පරීක්ෂා කරන්න',
    reuploadDocBtn: 'නැවත අප්ලෝඩ් කරන්න',
    autoMatchDropTitle: 'ඕනෑම අමතර ලියවිල්ලක ඡායාරූපයක් මෙතැනට දමන්න',
    autoMatchDropHint:
      'උප්පැන්න සහතිකය, විදුලි/ජල බිල, NIC හෝ රිසිට්පතක් අප්ලෝඩ් කරන්න — AI එය ස්වයංක්‍රීයව ගළපා පරීක්ෂා කරයි.',
    printChecklistBtn: 'කාර්යාල ලැයිස්තුව මුද්‍රණය',
    startOverBtn: 'වෙනත් පෝරමයක්',
    helperTitle: 'ඉක්මන් පෝරම සහායක',
    helperSubtitle: 'සිංහල, දෙමළ, ඉංග්‍රීසි හෝ සිංග්ලිෂ් වලින් ටයිප් කර හෝ කතා කර අසන්න.',
    helperPlaceholder: 'උදා: "මේකට ග්‍රාම නිලධාරී අත්සන ඕනෙද?"',
    helperAttachForm: 'පුරවා අවසන් කළ පෝරමය අමුණන්න',
    helperReviewReady: 'පරීක්ෂා කිරීමට සූදානම්',
    helperReviewComplete: 'පරීක්ෂාව අවසන් — තවත් ප්‍රශ්න අසන්න',
    helperRemoveForm: 'අමුණා ඇති පෝරමය ඉවත් කරන්න',
    helperUploadDisclosure:
      'අමුණන පෝරම Google Gemini මගින් පරීක්ෂා කරයි. RajaSeva ඒවා ගබඩා නොකරයි. ලේඛනය බෙදා ගැනීමට ඔබ එකඟ නම් පමණක් අප්ලෝඩ් කරන්න.',
    helperReviewPrompt:
      'මා පුරවා ඇති පෝරමය පරීක්ෂා කර, අඩු හෝ නිවැරදි කළ යුතු දේ කියන්න.',
    voiceStart: 'කතා කරන්න',
    voiceStop: 'නවත්වන්න',
    statusVerified: 'තහවුරු විය',
    statusAttention: 'අවධානය යොමු කරන්න',
    statusWrong: 'වැරදි ලියවිල්ලකි',
    statusPending: 'තවම පරීක්ෂා කර නැත',
  },
  ta: {
    tagline: 'இலங்கை அரச படிவ உதவியாளர்',
    privacyNotice:
      'தனியுரிமை பாதுகாப்பு: உங்கள் ஆவணங்கள் நினைவகத்தில் மட்டுமே சரிபார்க்கப்படும், சேவையகத்தில் சேமிக்கப்படாது.',
    askHelper: 'உதவி கேளுங்கள்',
    step1Label: '01. படிவத்தைத் தேர்ந்தெடுக்கவும்',
    step2Label: '02. AI படிவ விளக்கம்',
    step3Label: '03. ஆவண சரிபார்ப்பு',
    heroTitle: 'அரச அலுவலகத்திற்குச் செல்வதற்கு முன் எந்தப் படிவத்தையும் தெளிவாகப் புரிந்துகொள்ளுங்கள்.',
    heroSubtitle:
      'உங்கள் படிவத்தின் புகைப்படம் அல்லது PDF ஐ பதிவேற்றவும்—அல்லது பொதுவான விண்ணப்பத்தைத் தேர்ந்தெடுத்து தேவையான ஆவணங்களை முன்கூட்டியே சரிபார்க்கவும்.',
    uploadTitle: 'அரச படிவத்தைப் பதிவேற்றவும்',
    uploadHint: 'படிவத்தின் புகைப்படம் அல்லது PDF கோப்பை இங்கே இழுத்துப் போடவும் அல்லது தேர்ந்தெடுக்கவும்.',
    uploadFormats: 'JPG, PNG, WebP அல்லது PDF (அதிகபட்சம் 10 MB)',
    analyzeButton: 'AI மூலம் பகுப்பாய்வு செய்க',
    analyzingButton: 'படிவம் பகுப்பாய்வு செய்யப்படுகிறது…',
    presetsHeading: 'அல்லது பொதுவான படிவத்துடன் உடனே தொடங்கவும்',
    presetsSubheading: 'ஒரே கிளிக்கில் இலங்கை அரச படிவங்கள்',
    tryPreset: 'பகுப்பாய்வு செய்க',
    summaryHeading: 'எளிய விளக்கம்',
    readAloud: 'சத்தமாகப் படி',
    stopReading: 'நிறுத்து',
    officeTimeLabel: 'மதிப்பிடப்பட்ட நேரம்',
    trickyFieldsHeading: 'முக்கிய பகுதிகளின் விளக்கம்',
    whatToWrite: 'என்ன எழுத வேண்டும்',
    commonMistake: 'தவிர்க்க வேண்டிய பொதுவான தவறு',
    searchFieldsPlaceholder: 'பகுதிகளைத் தேடுங்கள்…',
    verificationHeading: 'துணை ஆவணங்களின் தயார்நிலை சரிபார்ப்பு',
    readinessLabel: 'அலுவலக பயண தயார்நிலை',
    mandatoryLabel: 'கட்டாயம்',
    optionalLabel: 'பொருந்தினால் மட்டும்',
    uploadDocBtn: 'புகைப்படத்தைச் சரிபார்',
    reuploadDocBtn: 'மாற்றுக',
    autoMatchDropTitle: 'எந்தத் துணை ஆவணப் புகைப்படத்தையும் இங்கே போடவும்',
    autoMatchDropHint:
      'பிறப்புச் சான்றிதழ், மின்சார/நீர் பில், NIC அல்லது புகைப்பட ரசீதைப் பதிவேற்றவும் — AI தானாகவே சரிபார்க்கும்.',
    printChecklistBtn: 'அலுவலக சரிபார்ப்புப் பட்டியல்',
    startOverBtn: 'வேறு படிவம்',
    helperTitle: 'விரைவு படிவ உதவியாளர்',
    helperSubtitle: 'தமிழ், சிங்களம், ஆங்கிலம் அல்லது சிங்கிலிஷில் தட்டச்சு செய்து அல்லது பேசி கேளுங்கள்.',
    helperPlaceholder: 'எ.கா: "இதற்கு கிராம சேவகர் கையொப்பம் தேவையா?"',
    helperAttachForm: 'பூர்த்தி செய்த படிவத்தை இணைக்கவும்',
    helperReviewReady: 'சரிபார்க்கத் தயார்',
    helperReviewComplete: 'சரிபார்ப்பு முடிந்தது — தொடர்ந்து கேளுங்கள்',
    helperRemoveForm: 'இணைக்கப்பட்ட படிவத்தை அகற்றவும்',
    helperUploadDisclosure:
      'இணைக்கப்படும் படிவங்கள் Google Gemini மூலம் சரிபார்க்கப்படும். RajaSeva அவற்றைச் சேமிக்காது. ஆவணத்தைப் பகிர நீங்கள் சம்மதித்தால் மட்டுமே பதிவேற்றவும்.',
    helperReviewPrompt:
      'நான் பூர்த்தி செய்த படிவத்தைச் சரிபார்த்து, விடுபட்டவை அல்லது திருத்த வேண்டியவற்றைக் கூறுங்கள்.',
    voiceStart: 'பேசி கேளுங்கள்',
    voiceStop: 'நிறுத்து',
    statusVerified: 'சரிபார்க்கப்பட்டது',
    statusAttention: 'கவனம் தேவை',
    statusWrong: 'தவறான ஆவணம்',
    statusPending: 'சரிபார்க்கப்படவில்லை',
  },
  singlish: {
    tagline: 'Sri Lankan GovForm Copilot',
    privacyNotice:
      'Privacy-First: Oyage documents server ekaka save wenne na — in-memory witharai check karanne.',
    askHelper: 'Prashna Ahanna',
    step1Label: '01. Form Eka Thoranna',
    step2Label: '02. AI Form Breakdown',
    step3Label: '03. Documents Check Karanna',
    heroTitle: 'Office ekata yanna kalin Sri Lankan government form eka hariyatama therum ganna.',
    heroSubtitle:
      'Form eke photo ekak hari PDF ekak hari upload karanna—naththam pahala common form ekak click karala documents okkoma ready da kiyala balaganna.',
    uploadTitle: 'Oyage government form eka upload karanna',
    uploadHint: 'Form photo ekak hari PDF ekak hari methanata drag karanna, naththam select karanna.',
    uploadFormats: 'JPG, PNG, WebP, or PDF (max 10 MB)',
    analyzeButton: 'AI Eken Form Eka Check Karanna',
    analyzingButton: 'Form eka check karanawa…',
    presetsHeading: 'Naththam common form ekakin instant test karanna',
    presetsSubheading: 'One-click Sri Lankan government form presets',
    tryPreset: 'Me form eka balanna',
    summaryHeading: 'Sarala Summary Eka',
    readAloud: 'Kiyawala Ahanna',
    stopReading: 'Nawaththanna',
    officeTimeLabel: 'Office Eke Yana Welaawa',
    trickyFieldsHeading: 'Purawanna Amaru Kotas Pahadili Kireema',
    whatToWrite: 'Liyanna one de',
    commonMistake: 'Godaak aya karana waradda',
    searchFieldsPlaceholder: 'Field ekak hoyanna…',
    verificationHeading: 'Supporting Documents Ready Da Kiyala Check Karanna',
    readinessLabel: 'Trip Readiness Score',
    mandatoryLabel: 'Aniwaryai',
    optionalLabel: 'Adala nam witharai',
    uploadDocBtn: 'Photo Check Karanna',
    reuploadDocBtn: 'Aluth Photo Ekak',
    autoMatchDropTitle: 'Supporting document photo ekak methanata danna',
    autoMatchDropHint:
      'Birth certificate, light/water bill, NIC, studio slip upload karanna — AI eka auto-match karala check karai.',
    printChecklistBtn: 'Office Visit Checklist',
    startOverBtn: 'Wena Form Ekak',
    helperTitle: 'Quick Form Helper',
    helperSubtitle: 'Singlish, Sinhala, Tamil, or English walin type karala hari katha karala hari ahanna.',
    helperPlaceholder: 'Ahanna e.g. "Mekata Grama Niladhari sign eka oneda?"',
    helperAttachForm: 'Purawala iwara form eka attach karanna',
    helperReviewReady: 'Review karanna ready',
    helperReviewComplete: 'Review iwari — follow-up ahanna',
    helperRemoveForm: 'Attach kala form eka remove karanna',
    helperUploadDisclosure:
      'Attach karana forms Google Gemini eken review karanawa. RajaSeva ewa save karanne na. Document eka share karanna kamathi nam witharak upload karanna.',
    helperReviewPrompt:
      'Mama purawala form eka review karala, adu dewal hari hadanna one dewal hari kiyanna.',
    voiceStart: 'Katha karanna',
    voiceStop: 'Nawaththanna',
    statusVerified: 'Hari / Verified',
    statusAttention: 'Poddak Balanna',
    statusWrong: 'Waradi Document Ekak',
    statusPending: 'Thama Check Kale Na',
  },
};
