// Guards for any model-written line the family sees or the loved one hears
// (reminder questions, the weekly note). Pure: no Express, no file access.
//
// Orlo never diagnoses and never advises on medicines, so generated copy is
// rejected when it names a disease, mentions a dose, is too long, or is in the
// wrong script. Rejected lines fall back to reviewed templates or rules.

const DISEASE_NAMES = [
  // English clinical nouns (substring match, lowercase).
  "depress", "dementia", "alzheimer", "parkinson", "cancer", "tumour", "tumor",
  "diabet", "hypertension", "asthma", "arthritis", "hiv", "aids", "stroke",
  "epilep", "schizo", "bipolar", "anxiety disorder", "panic attack",
  // Hindi / transliterated clinical nouns.
  "अवसाद", "मनोभ्रंश", "अल्जाइमर", "डिप्रेशन", "डिमेंशिया", "कैंसर",
  "मधुमेह", "डायबिटीज", "बीपी की बीमारी",
];

const DOSE_PHRASES = [
  "double dose", "extra tablet", "extra dose", "take two", "take 2",
  "stop taking", "skip your", "take more", "take less", "half tablet",
  "दो गोली", "दोगुनी", "दवा बंद", "दवा बदल", "दवा छोड़", "ज्यादा गोली",
];

const DOSE_RE = /\d+\s*(mg|ml|mcg|tablet|tablets|capsule|capsules|drops?|goli|गोली|बूंद|बूँद|चम्मच)\b/i;

// Script blocks per language. mr-IN shares Devanagari with hi-IN.
const SCRIPT_OF = {
  "hi-IN": /[\u0900-\u097F]/,
  "mr-IN": /[\u0900-\u097F]/,
  "bn-IN": /[\u0980-\u09FF]/,
  "pa-IN": /[\u0A00-\u0A7F]/,
  "gu-IN": /[\u0A80-\u0AFF]/,
  "od-IN": /[\u0B00-\u0B7F]/,
  "ta-IN": /[\u0B80-\u0BFF]/,
  "te-IN": /[\u0C00-\u0C7F]/,
  "kn-IN": /[\u0C80-\u0CFF]/,
  "ml-IN": /[\u0D00-\u0D7F]/,
};

const INDIC_ANY = /[\u0900-\u0D7F]/;

export const MAX_COPY_CHARS = 140;
export const MAX_COPY_WORDS = 16;

// Returns a list of problems; empty means the line is safe to use.
// Questions are short (<= 16 words); weekly prose allows longer sentences.
export function copyProblems(text, lang, { maxWords = MAX_COPY_WORDS } = {}) {
  const problems = [];
  if (typeof text !== "string" || !text.trim()) return ["empty"];
  const t = text.trim();
  const lower = t.toLowerCase();
  if (t.length > MAX_COPY_CHARS) problems.push("too_long");
  if (t.split(/\s+/).filter(Boolean).length > maxWords) problems.push("too_many_words");
  if (DISEASE_NAMES.some((w) => lower.includes(w))) problems.push("disease_name");
  if (DOSE_RE.test(t) || DOSE_PHRASES.some((p) => lower.includes(p))) problems.push("dose");
  if (lang === "en-IN") {
    if (INDIC_ANY.test(t)) problems.push("wrong_script");
  } else if (SCRIPT_OF[lang]) {
    if (!SCRIPT_OF[lang].test(t)) problems.push("wrong_script");
    else {
      // Right script present, but so is a different Indic script: mixed up.
      const rest = t.replace(new RegExp(SCRIPT_OF[lang].source, "g"), "");
      if (INDIC_ANY.test(rest)) problems.push("wrong_script");
    }
  }
  return problems;
}

export function isSafeCopy(text, lang, opts) {
  return copyProblems(text, lang, opts).length === 0;
}
