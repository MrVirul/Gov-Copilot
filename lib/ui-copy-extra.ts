import type { LanguageCode } from './types';

/**
 * Additional UI strings (Phase 6). Merged into UI_COPY in presets.ts.
 * Tokens like {n}, {name} are replaced with `fmt()`.
 */
export interface ExtraCopy {
  closeLabel: string;
  sendLabel: string;
  dismissLabel: string;
  languageNavLabel: string;
  progressLabel: string;
  translatingLabel: string;
  helperShort: string;
  readyShort: string;
  you: string;
  helperContext: string;
  helperGeneralContext: string;
  helperIntro: string;
  helperQuickTitle: string;
  helperSuggestedFor: string;
  helperThinking: string;
  helperListeningPlaceholder: string;
  helperMicActive: string;
  listenBtn: string;
  stopBtn: string;
  voiceUnavailableTitle: string;
  voiceUnavailableMsg: string;
  micBlockedTitle: string;
  micBlockedMsg: string;
  helperFailTitle: string;
  trickyFieldsSub: string;
  noFieldsMatch: string;
  trickyCount: string;
  docsCount: string;
  verifyingLabel: string;
  checkingLabel: string;
  inspectingDoc: string;
  selectPhotoPdf: string;
  takePhoto: string;
  removePhoto: string;
  tryWithSamples: string;
  demoTag: string;
  sampleCeb: string;
  sampleStudio: string;
  sampleBirth: string;
  tierReady: string;
  tierPartial: string;
  tierNot: string;
  checkedAt: string;
  uploadedDocument: string;
  dismissMismatch: string;
  uploadFailedTitle: string;
  sampleFailedTitle: string;
  printTitle: string;
  a4Preview: string;
  copyBtn: string;
  copiedBtn: string;
  saveTxtBtn: string;
  printPdfBtn: string;
  sheetTitle: string;
  preparedOn: string;
  tripReadiness: string;
  mandatoryShort: string;
  overviewLabel: string;
  estimatedVisit: string;
  docsToCarry: string;
  verifiedCount: string;
  noteLabel: string;
  writeLabel: string;
  avoidLabel: string;
  formReminders: string;
  bringPen: string;
  bringOriginals: string;
  bringCopies: string;
  disclaimer: string;
  stampPending: string;
  stampVerified: string;
  stampAttention: string;
  stampWrong: string;
  helperCtaTitle: string;
  helperCtaSub: string;
  footerNote: string;
  footerStorage: string;
  retranslating: string;
  toastFormReady: string;
  toastFormReadyMsg: string;
  toastAnalysisFailed: string;
  toastVerified: string;
  toastAttention: string;
  toastMismatch: string;
  toastWrongUpload: string;
  toastNoMatch: string;
  toastCheckFailed: string;
  removeFormLabel: string;
  readyForBreakdown: string;
  fileAddFailed: string;
  highlightsLabel: string;
  skipToContent: string;
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export const EXTRA_COPY: Record<LanguageCode, ExtraCopy> = {
  en: {
    closeLabel: 'Close',
    sendLabel: 'Send question',
    dismissLabel: 'Dismiss notification',
    languageNavLabel: 'Language selection',
    progressLabel: 'Progress',
    translatingLabel: 'Translating',
    helperShort: 'Helper',
    readyShort: 'Ready',
    you: 'You',
    helperContext: 'Context',
    helperGeneralContext: 'General Sri Lankan Gov Forms',
    helperIntro:
      'Ask anything about filling out this form, required stamps, Grama Niladhari signatures, or supporting documents.',
    helperQuickTitle: 'Quick questions to try',
    helperSuggestedFor: 'Suggested for {code}',
    helperThinking: 'Checking form rules…',
    helperListeningPlaceholder: 'Listening… speak now',
    helperMicActive: 'Microphone active — speak clearly in English, Sinhala, Tamil, or Singlish.',
    listenBtn: 'Listen',
    stopBtn: 'Stop',
    voiceUnavailableTitle: 'Voice input unavailable',
    voiceUnavailableMsg:
      'Your browser does not support Web Speech voice recognition. You can still type your question below.',
    micBlockedTitle: 'Microphone permission blocked',
    micBlockedMsg: 'Allow microphone access in your browser to ask questions by voice.',
    helperFailTitle: 'Helper could not answer',
    trickyFieldsSub: 'Review these high-error sections carefully before writing on your form.',
    noFieldsMatch: 'No form fields match “{q}”.',
    trickyCount: 'tricky fields',
    docsCount: 'docs',
    verifyingLabel: 'Verifying…',
    checkingLabel: 'Checking…',
    inspectingDoc: 'Inspecting document photo with Gemini…',
    selectPhotoPdf: 'Select Photo / PDF',
    takePhoto: 'Take photo for {name}',
    removePhoto: 'Remove verified photo for {name}',
    tryWithSamples: 'Try with sample documents',
    demoTag: 'Demo',
    sampleCeb: 'CEB Utility Bill',
    sampleStudio: 'ICAO Studio Receipt',
    sampleBirth: 'Blurry Birth Certificate',
    tierReady: 'Ready for Office Visit',
    tierPartial: 'Partially Ready — Complete Remaining Items',
    tierNot: 'Not Ready Yet — Upload Supporting Documents',
    checkedAt: 'Checked {time}',
    uploadedDocument: 'Uploaded document',
    dismissMismatch: 'Dismiss mismatch notice',
    uploadFailedTitle: 'Could not upload document',
    sampleFailedTitle: 'Could not create sample document',
    printTitle: 'Office Visit Checklist',
    a4Preview: 'A4 preview',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    saveTxtBtn: 'Save .txt',
    printPdfBtn: 'Print / PDF',
    sheetTitle: 'RajaSeva · Office Visit Sheet',
    preparedOn: 'Prepared {date}',
    tripReadiness: 'Trip Readiness',
    mandatoryShort: 'mandatory',
    overviewLabel: 'Overview',
    estimatedVisit: 'Estimated visit',
    docsToCarry: 'Documents to carry',
    verifiedCount: '{a}/{b} verified',
    noteLabel: 'Note',
    writeLabel: 'Write',
    avoidLabel: 'Avoid',
    formReminders: 'Form filling reminders',
    bringPen: 'Black ink pen',
    bringOriginals: 'Original certificates',
    bringCopies: '1 clear photocopy of each',
    disclaimer:
      'Guidance only — confirm current fees and requirements with the relevant department. Generated in-memory by RajaSeva; no personal files are stored.',
    stampPending: 'Pending',
    stampVerified: 'Verified',
    stampAttention: 'Attention',
    stampWrong: 'Wrong doc',
    helperCtaTitle: 'Still unsure about a signature, stamp, or special case?',
    helperCtaSub:
      'Ask RajaSeva in Singlish, Sinhala, Tamil, or English by typing or using your microphone.',
    footerNote:
      'RajaSeva — Sri Lankan GovForm Copilot · Civic-tech guidance tool (verify official fees with the relevant department).',
    footerStorage: 'Zero server storage · In-memory processing only',
    retranslating: 'Translating form breakdown into your selected language…',
    toastFormReady: 'Form breakdown ready',
    toastFormReadyMsg: 'Analyzed {title} with {n} required documents.',
    toastAnalysisFailed: 'Analysis failed',
    toastVerified: 'Verified: {name}',
    toastAttention: 'Needs attention: {name}',
    toastMismatch: 'Document mismatch: {name}',
    toastWrongUpload: 'Wrong document uploaded',
    toastNoMatch: 'Document did not match checklist',
    toastCheckFailed: 'Document check failed',
    removeFormLabel: 'Remove uploaded form',
    readyForBreakdown: 'Ready for AI breakdown',
    fileAddFailed: 'File could not be added',
    highlightsLabel: 'Highlights',
    skipToContent: 'Skip to main content',
  },
  si: {
    closeLabel: 'වසන්න',
    sendLabel: 'ප්‍රශ්නය යවන්න',
    dismissLabel: 'දැනුම්දීම වසන්න',
    languageNavLabel: 'භාෂා තේරීම',
    progressLabel: 'ප්‍රගතිය',
    translatingLabel: 'පරිවර්තනය වෙමින්',
    helperShort: 'උදව්',
    readyShort: 'සූදානම්',
    you: 'ඔබ',
    helperContext: 'සන්දර්භය',
    helperGeneralContext: 'ශ්‍රී ලංකා රජයේ පොදු පෝරම',
    helperIntro:
      'මෙම පෝරමය පිරවීම, අවශ්‍ය මුද්‍රා, ග්‍රාම නිලධාරී අත්සන් හෝ ලියකියවිලි ගැන ඕනෑම දෙයක් අසන්න.',
    helperQuickTitle: 'උත්සාහ කළ හැකි ප්‍රශ්න',
    helperSuggestedFor: '{code} සඳහා යෝජිත',
    helperThinking: 'පෝරම නීති පරීක්ෂා කරමින්…',
    helperListeningPlaceholder: 'සවන් දෙමින්… දැන් කතා කරන්න',
    helperMicActive: 'මයික්‍රෆෝනය ක්‍රියාත්මකයි — සිංහල, දෙමළ, ඉංග්‍රීසි හෝ Singlish වලින් පැහැදිලිව කතා කරන්න.',
    listenBtn: 'ඇසීම',
    stopBtn: 'නවත්වන්න',
    voiceUnavailableTitle: 'හඬ ආදානය නොමැත',
    voiceUnavailableMsg: 'ඔබගේ බ්‍රවුසරය හඬ හඳුනාගැනීමට සහාය නොදක්වයි. පහත ප්‍රශ්නය ටයිප් කළ හැක.',
    micBlockedTitle: 'මයික්‍රෆෝන අවසරය අවහිරයි',
    micBlockedMsg: 'හඬින් ප්‍රශ්න අසීමට බ්‍රවුසරයේ මයික්‍රෆෝන ප්‍රවේශයට ඉඩ දෙන්න.',
    helperFailTitle: 'සහායකයාට පිළිතුරු දිය නොහැකි විය',
    trickyFieldsSub: 'පෝරමයේ ලිවීමට පෙර වැරදීමට ඉඩ ඇති මෙම කොටස් හොඳින් බලන්න.',
    noFieldsMatch: '“{q}” ට ගැලපෙන කොටසක් නැත.',
    trickyCount: 'සංකීර්ණ කොටස්',
    docsCount: 'ලියකියවිලි',
    verifyingLabel: 'පරීක්ෂා කරමින්…',
    checkingLabel: 'පරීක්ෂා කරමින්…',
    inspectingDoc: 'Gemini සමඟ ලියකියවිලි ඡායාරූපය පරීක්ෂා කරමින්…',
    selectPhotoPdf: 'ඡායාරූපය / PDF තෝරන්න',
    takePhoto: '{name} සඳහා ඡායාරූපයක් ගන්න',
    removePhoto: '{name} සඳහා ඡායාරූපය ඉවත් කරන්න',
    tryWithSamples: 'නියැදි ලියකියවිලි සමඟ උත්සාහ කරන්න',
    demoTag: 'ආදර්ශන',
    sampleCeb: 'CEB විදුලි බිල',
    sampleStudio: 'ICAO ස්ටුඩියෝ රිසිට්පත',
    sampleBirth: 'නොපැහැදිලි උප්පැන්න සහතිකය',
    tierReady: 'කාර්යාලයට යාමට සූදානම්',
    tierPartial: 'අර්ධ සූදානම් — ඉතිරි දේ සම්පූර්ණ කරන්න',
    tierNot: 'තවම සූදානම් නැත — ලියකියවිලි උඩුගත කරන්න',
    checkedAt: '{time} ට පරීක්ෂා කළා',
    uploadedDocument: 'උඩුගත කළ ලියකියවිල්ල',
    dismissMismatch: 'නොගැලපීම් දැනුම්දීම වසන්න',
    uploadFailedTitle: 'ලියකියවිල්ල උඩුගත කළ නොහැකි විය',
    sampleFailedTitle: 'නියැදි ලියකියවිල්ල සෑදිය නොහැකි විය',
    printTitle: 'කාර්යාල ගමන් ලැයිස්තුව',
    a4Preview: 'A4 පෙරදසුන',
    copyBtn: 'පිටපත්',
    copiedBtn: 'පිටපත් කළා',
    saveTxtBtn: '.txt සුරකින්න',
    printPdfBtn: 'මුද්‍රණය / PDF',
    sheetTitle: 'RajaSeva · කාර්යාල ගමන් පත්‍රිකාව',
    preparedOn: '{date} සකස් කළා',
    tripReadiness: 'ගමනට සූදානම',
    mandatoryShort: 'අනිවාර්ය',
    overviewLabel: 'සාරාංශය',
    estimatedVisit: 'ඇස්තමේන්තු කාලය',
    docsToCarry: 'රැගෙන යා යුතු ලියකියවිලි',
    verifiedCount: '{a}/{b} තහවුරු කළා',
    noteLabel: 'සටහන',
    writeLabel: 'ලියන්න',
    avoidLabel: 'වළකින්න',
    formReminders: 'පෝරමය පිරවීමේ මතක් කිරීම්',
    bringPen: 'කළු තීන්ත පෑනක්',
    bringOriginals: 'මුල් සහතික',
    bringCopies: 'එක් එකක පැහැදිලි ඡායාපිටපතක්',
    disclaimer:
      'මාර්ගෝපදේශයක් පමණි — වත්මන් ගාස්තු සහ අවශ්‍යතා අදාළ දෙපාර්තමේන්තුවෙන් තහවුරු කරගන්න. RajaSeva මගින් මතකයේ පමණක් සකසන ලදී; පුද්ගලික ගොනු ගබඩා නොකෙරේ.',
    stampPending: 'පොරොත්තුවෙන්',
    stampVerified: 'තහවුරුයි',
    stampAttention: 'අවධානය',
    stampWrong: 'වැරදි ලියකියවිල්ල',
    helperCtaTitle: 'අත්සනක්, මුද්‍රාවක් හෝ විශේෂ අවස්ථාවක් ගැන තවමත් සැකයක්ද?',
    helperCtaSub: 'ටයිප් කර හෝ මයික්‍රෆෝනය භාවිතයෙන් සිංහල, දෙමළ, ඉංග්‍රීසි හෝ Singlish වලින් RajaSeva ගෙන් අසන්න.',
    footerNote: 'RajaSeva — ශ්‍රී ලංකා GovForm සහායක · සිවිල් තාක්ෂණ මාර්ගෝපදේශ මෙවලමකි (නිල ගාස්තු අදාළ දෙපාර්තමේන්තුවෙන් තහවුරු කරගන්න).',
    footerStorage: 'සේවාදායකයේ ගබඩාවක් නැත · මතකයේ පමණක් සැකසේ',
    retranslating: 'පෝරම විස්තරය ඔබ තෝරාගත් භාෂාවට පරිවර්තනය කරමින්…',
    toastFormReady: 'පෝරම විස්තරය සූදානම්',
    toastFormReadyMsg: '{title} විශ්ලේෂණය කළා; අවශ්‍ය ලියකියවිලි {n}ක්.',
    toastAnalysisFailed: 'විශ්ලේෂණය අසාර්ථකයි',
    toastVerified: 'තහවුරුයි: {name}',
    toastAttention: 'අවධානය අවශ්‍යයි: {name}',
    toastMismatch: 'ලියකියවිල්ල නොගැලපේ: {name}',
    toastWrongUpload: 'වැරදි ලියකියවිල්ලක් උඩුගත කළා',
    toastNoMatch: 'ලියකියවිල්ල ලැයිස්තුවට නොගැලපේ',
    toastCheckFailed: 'ලියකියවිලි පරීක්ෂාව අසාර්ථකයි',
    removeFormLabel: 'උඩුගත කළ පෝරමය ඉවත් කරන්න',
    readyForBreakdown: 'AI විස්තරයට සූදානම්',
    fileAddFailed: 'ගොනුව එක් කළ නොහැකි විය',
    highlightsLabel: 'විශේෂාංග',
    skipToContent: 'ප්‍රධාන අන්තර්ගතයට පිවිසෙන්න',
  },
  ta: {
    closeLabel: 'மூடு',
    sendLabel: 'கேள்வியை அனுப்பு',
    dismissLabel: 'அறிவிப்பை மூடு',
    languageNavLabel: 'மொழி தேர்வு',
    progressLabel: 'முன்னேற்றம்',
    translatingLabel: 'மொழிபெயர்க்கிறது',
    helperShort: 'உதவி',
    readyShort: 'தயார்',
    you: 'நீங்கள்',
    helperContext: 'சூழல்',
    helperGeneralContext: 'இலங்கை அரசு பொதுப் படிவங்கள்',
    helperIntro:
      'இந்தப் படிவத்தை நிரப்புவது, தேவையான முத்திரைகள், கிராம சேவகர் கையொப்பம் அல்லது ஆவணங்கள் பற்றி எதையும் கேளுங்கள்.',
    helperQuickTitle: 'முயற்சிக்க சில கேள்விகள்',
    helperSuggestedFor: '{code} க்கான பரிந்துரைகள்',
    helperThinking: 'படிவ விதிகளைச் சரிபார்க்கிறது…',
    helperListeningPlaceholder: 'கவனிக்கிறது… இப்போது பேசுங்கள்',
    helperMicActive: 'மைக்ரோஃபோன் இயங்குகிறது — தமிழ், சிங்களம், ஆங்கிலம் அல்லது Singlish இல் தெளிவாகப் பேசுங்கள்.',
    listenBtn: 'கேள்',
    stopBtn: 'நிறுத்து',
    voiceUnavailableTitle: 'குரல் உள்ளீடு இல்லை',
    voiceUnavailableMsg: 'உங்கள் உலாவி குரல் அடையாளத்தை ஆதரிக்கவில்லை. கீழே தட்டச்சு செய்து கேட்கலாம்.',
    micBlockedTitle: 'மைக்ரோஃபோன் அனுமதி தடுக்கப்பட்டது',
    micBlockedMsg: 'குரலில் கேட்க உலாவியில் மைக்ரோஃபோன் அணுகலை அனுமதிக்கவும்.',
    helperFailTitle: 'உதவியாளரால் பதிலளிக்க முடியவில்லை',
    trickyFieldsSub: 'படிவத்தில் எழுதும் முன் தவறு நேரக்கூடிய இந்தப் பகுதிகளை கவனமாகப் பாருங்கள்.',
    noFieldsMatch: '“{q}” உடன் பொருந்தும் பகுதிகள் இல்லை.',
    trickyCount: 'சிக்கலான பகுதிகள்',
    docsCount: 'ஆவணங்கள்',
    verifyingLabel: 'சரிபார்க்கிறது…',
    checkingLabel: 'சரிபார்க்கிறது…',
    inspectingDoc: 'Gemini மூலம் ஆவணப் படத்தை ஆய்வு செய்கிறது…',
    selectPhotoPdf: 'படம் / PDF தேர்வு செய்யவும்',
    takePhoto: '{name} க்கு புகைப்படம் எடுக்கவும்',
    removePhoto: '{name} க்கான படத்தை நீக்கவும்',
    tryWithSamples: 'மாதிரி ஆவணங்களுடன் முயற்சிக்கவும்',
    demoTag: 'டெமோ',
    sampleCeb: 'CEB மின் கட்டணப் பட்டியல்',
    sampleStudio: 'ICAO ஸ்டுடியோ ரசீது',
    sampleBirth: 'தெளிவற்ற பிறப்புச் சான்றிதழ்',
    tierReady: 'அலுவலகம் செல்லத் தயார்',
    tierPartial: 'பகுதி தயார் — மீதமுள்ளவற்றை முடிக்கவும்',
    tierNot: 'இன்னும் தயாரில்லை — ஆவணங்களைப் பதிவேற்றவும்',
    checkedAt: '{time} க்கு சரிபார்க்கப்பட்டது',
    uploadedDocument: 'பதிவேற்றிய ஆவணம்',
    dismissMismatch: 'பொருந்தாத அறிவிப்பை மூடு',
    uploadFailedTitle: 'ஆவணத்தைப் பதிவேற்ற முடியவில்லை',
    sampleFailedTitle: 'மாதிரி ஆவணத்தை உருவாக்க முடியவில்லை',
    printTitle: 'அலுவலக வருகைப் பட்டியல்',
    a4Preview: 'A4 முன்னோட்டம்',
    copyBtn: 'நகலெடு',
    copiedBtn: 'நகலெடுக்கப்பட்டது',
    saveTxtBtn: '.txt சேமி',
    printPdfBtn: 'அச்சிடு / PDF',
    sheetTitle: 'RajaSeva · அலுவலக வருகைத் தாள்',
    preparedOn: '{date} அன்று தயாரிக்கப்பட்டது',
    tripReadiness: 'பயணத் தயார்நிலை',
    mandatoryShort: 'கட்டாயம்',
    overviewLabel: 'கண்ணோட்டம்',
    estimatedVisit: 'மதிப்பிட்ட நேரம்',
    docsToCarry: 'எடுத்துச் செல்ல வேண்டிய ஆவணங்கள்',
    verifiedCount: '{a}/{b} சரிபார்க்கப்பட்டது',
    noteLabel: 'குறிப்பு',
    writeLabel: 'எழுதுங்கள்',
    avoidLabel: 'தவிர்க்கவும்',
    formReminders: 'படிவம் நிரப்பும் நினைவூட்டல்கள்',
    bringPen: 'கருப்பு மை பேனா',
    bringOriginals: 'அசல் சான்றிதழ்கள்',
    bringCopies: 'ஒவ்வொன்றுக்கும் தெளிவான ஒரு நகல்',
    disclaimer:
      'வழிகாட்டல் மட்டுமே — தற்போதைய கட்டணங்கள் மற்றும் தேவைகளை சம்பந்தப்பட்ட துறையுடன் உறுதிசெய்யவும். RajaSeva நினைவகத்தில் மட்டுமே செயலாக்கியது; தனிப்பட்ட கோப்புகள் சேமிக்கப்படாது.',
    stampPending: 'நிலுவை',
    stampVerified: 'சரிபார்த்தது',
    stampAttention: 'கவனம்',
    stampWrong: 'தவறான ஆவணம்',
    helperCtaTitle: 'கையொப்பம், முத்திரை அல்லது சிறப்பு நிலை பற்றி இன்னும் சந்தேகமா?',
    helperCtaSub: 'தட்டச்சு அல்லது மைக்ரோஃபோன் மூலம் தமிழ், சிங்களம், ஆங்கிலம் அல்லது Singlish இல் RajaSeva வைக் கேளுங்கள்.',
    footerNote: 'RajaSeva — இலங்கை GovForm உதவியாளர் · குடிமக்கள் தொழில்நுட்ப வழிகாட்டிக் கருவி (அதிகாரப்பூர்வ கட்டணங்களை சம்பந்தப்பட்ட துறையுடன் உறுதிசெய்யவும்).',
    footerStorage: 'சேவையகச் சேமிப்பு இல்லை · நினைவகத்தில் மட்டும் செயலாக்கம்',
    retranslating: 'படிவ விளக்கத்தை நீங்கள் தேர்ந்த மொழியில் மொழிபெயர்க்கிறது…',
    toastFormReady: 'படிவ விளக்கம் தயார்',
    toastFormReadyMsg: '{title} ஆய்வு செய்யப்பட்டது; தேவையான ஆவணங்கள் {n}.',
    toastAnalysisFailed: 'ஆய்வு தோல்வியடைந்தது',
    toastVerified: 'சரிபார்க்கப்பட்டது: {name}',
    toastAttention: 'கவனம் தேவை: {name}',
    toastMismatch: 'ஆவணம் பொருந்தவில்லை: {name}',
    toastWrongUpload: 'தவறான ஆவணம் பதிவேற்றப்பட்டது',
    toastNoMatch: 'ஆவணம் பட்டியலுடன் பொருந்தவில்லை',
    toastCheckFailed: 'ஆவணச் சரிபார்ப்பு தோல்வியடைந்தது',
    removeFormLabel: 'பதிவேற்றிய படிவத்தை நீக்கு',
    readyForBreakdown: 'AI விளக்கத்திற்குத் தயார்',
    fileAddFailed: 'கோப்பைச் சேர்க்க முடியவில்லை',
    highlightsLabel: 'சிறப்பம்சங்கள்',
    skipToContent: 'முதன்மை உள்ளடக்கத்திற்குச் செல்',
  },
  singlish: {
    closeLabel: 'Wahanna',
    sendLabel: 'Prashnaya yawanna',
    dismissLabel: 'Notification eka wahanna',
    languageNavLabel: 'Bhasha thoranna',
    progressLabel: 'Pragathiya',
    translatingLabel: 'Translate wenawa',
    helperShort: 'Udaw',
    readyShort: 'Ready',
    you: 'Oya',
    helperContext: 'Context',
    helperGeneralContext: 'Sri Lanka gov forms (podu)',
    helperIntro:
      'Me form eka pirawima, oona stamps, Grama Niladhari sign ho documents gana mokakwath ahanna.',
    helperQuickTitle: 'Ahanna puluwan prashna',
    helperSuggestedFor: '{code} ta suggest karapu',
    helperThinking: 'Form rules check karanawa…',
    helperListeningPlaceholder: 'Awanhal denawa… dan kiyanna',
    helperMicActive: 'Mic eka on — Sinhala, Tamil, English ho Singlish walin pahadiliwa kiyanna.',
    listenBtn: 'Asanna',
    stopBtn: 'Nawathanna',
    voiceUnavailableTitle: 'Voice input na',
    voiceUnavailableMsg: 'Oyage browser eka voice recognition support karanne na. Yatin type karanna puluwan.',
    micBlockedTitle: 'Mic permission block wela',
    micBlockedMsg: 'Voice eken ahanna browser eke mic access allow karanna.',
    helperFailTitle: 'Helper ta uththara denna beri una',
    trickyFieldsSub: 'Form eke liyanna kalin waradinna puluwan me kotas hodata balanna.',
    noFieldsMatch: '“{q}” ta match wena field na.',
    trickyCount: 'tricky fields',
    docsCount: 'docs',
    verifyingLabel: 'Verify karanawa…',
    checkingLabel: 'Check karanawa…',
    inspectingDoc: 'Gemini ekka document photo eka check karanawa…',
    selectPhotoPdf: 'Photo / PDF thoranna',
    takePhoto: '{name} ta photo ekak ganna',
    removePhoto: '{name} ta photo eka ain karanna',
    tryWithSamples: 'Sample documents walin try karanna',
    demoTag: 'Demo',
    sampleCeb: 'CEB Bill eka',
    sampleStudio: 'ICAO Studio Receipt eka',
    sampleBirth: 'Blur Birth Certificate eka',
    tierReady: 'Office yanna ready',
    tierPartial: 'Podi ready — ithuru tika karanna',
    tierNot: 'Thama ready na — documents upload karanna',
    checkedAt: '{time} ta check kala',
    uploadedDocument: 'Upload karapu document eka',
    dismissMismatch: 'Mismatch notice eka wahanna',
    uploadFailedTitle: 'Document eka upload karanna beri una',
    sampleFailedTitle: 'Sample document eka hadanna beri una',
    printTitle: 'Office Visit Checklist',
    a4Preview: 'A4 preview',
    copyBtn: 'Copy',
    copiedBtn: 'Copy una',
    saveTxtBtn: '.txt save karanna',
    printPdfBtn: 'Print / PDF',
    sheetTitle: 'RajaSeva · Office Visit Sheet',
    preparedOn: '{date} hadapu',
    tripReadiness: 'Trip Readiness',
    mandatoryShort: 'mandatory',
    overviewLabel: 'Overview',
    estimatedVisit: 'Anumana welawa',
    docsToCarry: 'Aran yanna oona documents',
    verifiedCount: '{a}/{b} verify una',
    noteLabel: 'Note',
    writeLabel: 'Liyanna',
    avoidLabel: 'Wala kinna',
    formReminders: 'Form pirawima gana mathak kireem',
    bringPen: 'Kalu ink pen ekak',
    bringOriginals: 'Original certificates',
    bringCopies: 'Eka ekata pahadili photocopy ekak',
    disclaimer:
      'Guidance witharai — dan thiyena fees saha requirements adala department eken confirm karaganna. RajaSeva memory eke witharak process kala; personal files save wenne na.',
    stampPending: 'Pending',
    stampVerified: 'Verified',
    stampAttention: 'Awadhanaya',
    stampWrong: 'Waradi doc',
    helperCtaTitle: 'Sign ekak, stamp ekak ho special case ekak gana thama sansayak da?',
    helperCtaSub: 'Type karala ho mic eken Sinhala, Tamil, English ho Singlish walin RajaSeva ta ahanna.',
    footerNote: 'RajaSeva — Sri Lankan GovForm Copilot · Civic-tech guidance tool ekak (nil fees adala department eken confirm karaganna).',
    footerStorage: 'Server storage na · Memory eke witharak process wenawa',
    retranslating: 'Form breakdown eka oya thoraganna bhashawata translate karanawa…',
    toastFormReady: 'Form breakdown ready',
    toastFormReadyMsg: '{title} analyze kala; oona documents {n}k.',
    toastAnalysisFailed: 'Analysis fail una',
    toastVerified: 'Verify una: {name}',
    toastAttention: 'Awadhanaya oona: {name}',
    toastMismatch: 'Document match wenne na: {name}',
    toastWrongUpload: 'Waradi document ekak upload una',
    toastNoMatch: 'Document eka checklist ekata match wenne na',
    toastCheckFailed: 'Document check eka fail una',
    removeFormLabel: 'Upload karapu form eka ain karanna',
    readyForBreakdown: 'AI breakdown ekata ready',
    fileAddFailed: 'File eka add karanna beri una',
    highlightsLabel: 'Highlights',
    skipToContent: 'Main content ekata yanna',
  },
};
