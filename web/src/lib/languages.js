// The 11 supported languages: code, the name in its own script, and in English.
export const LANGUAGES = [
  { code: "en-IN", native: "English", english: "English" },
  { code: "hi-IN", native: "हिन्दी", english: "Hindi" },
  { code: "bn-IN", native: "বাংলা", english: "Bengali" },
  { code: "ta-IN", native: "தமிழ்", english: "Tamil" },
  { code: "te-IN", native: "తెలుగు", english: "Telugu" },
  { code: "kn-IN", native: "ಕನ್ನಡ", english: "Kannada" },
  { code: "ml-IN", native: "മലയാളം", english: "Malayalam" },
  { code: "mr-IN", native: "मराठी", english: "Marathi" },
  { code: "gu-IN", native: "ગુજરાતી", english: "Gujarati" },
  { code: "pa-IN", native: "ਪੰਜਾਬੀ", english: "Punjabi" },
  { code: "od-IN", native: "ଓଡ଼ିଆ", english: "Odia" },
];

export function languageName(code) {
  return LANGUAGES.find((l) => l.code === code) || { code, native: code, english: code };
}
