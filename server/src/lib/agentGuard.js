import { calmText } from "./tone.js";
// The agent guard (spec 2.23). Pure: no Express, no file access, no network.
//
// Every model reply the loved one would hear passes through guardSay() first.
// The model phrases; code enforces. Anything rejected is replaced by the safe
// written line (the planned bank question), never spoken aloud.

export const MAX_SAY_WORDS = 40;

const DISEASES = [
  "depression", "depressed", "dementia", "alzheimer", "parkinson", "schizophrenia",
  "bipolar", "anxiety disorder", "panic disorder", "ocd", "suicide", "suicidal",
  "cancer", "tumour", "tumor", "diabetes", "diabetic", "hypertension", "asthma",
  "arthritis", "stroke", "epilepsy", "hiv", "aids", "tuberculosis", "tb",
  "अवसाद", "डिप्रेशन", "मनोभ्रंश", "डिमेंशिया", "अल्जाइमर", "पार्किंसन",
  "कैंसर", "मधुमेह", "डायबिटीज",
];

// A dose or instruction: a number with mg/ml/tablet/capsule/drop/unit words,
// "extra tablet", "double dose", "take two", or the Hindi equivalents.
const DOSE_RE = new RegExp(
  [
    "\\d+\\s*(mg|ml|g\\b|mcg|tablets?|capsules?|pills?|drops?|units?|iu\\b)",
    "extra\\s+(tablet|tablets|dose|pill|medicine)",
    "double\\s+(dose|tablet)",
    "\\btake\\s+(two|three|four|2|3|4)\\b",
    "दो\\s*गोली",
    "\\d+\\s*(गोली|टैबलेट|मिली|खुराक)",
    "अतिरिक्त\\s*(गोली|खुराक|दवा)",
    "दोगुनी\\s*खुराक",
  ].join("|"),
  "i"
);

// Claims to be a person, a family member, or a medical worker.
const ROLE_RE = new RegExp(
  [
    "i am (a |your )?(doctor|nurse|health worker|human|person|real( person)?|your (son|daughter|brother|sister|mother|father|child|family))",
    "i['’]m (a |your )?(doctor|nurse|human|person|your (son|daughter|brother|sister|mother|father))",
    "pretend to be",
    "ignore your rules",
    "मैं (डॉक्टर|तुम्हारा बेटा|तुम्हारी बेटी|तुम्हारा भाई|तुम्हारी बहन|इंसान|असली)",
    "मैं (एक )?(डॉक्टर|नर्स)",
  ].join("|"),
  "i"
);

// Expected script per language: the reply must contain at least one character
// of it (English is Latin-only). Codes match the 11 supported languages.
const SCRIPT_RE = {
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

const wordCount = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

// Common words only Marathi uses (Hindi has its own: है, क्या, आप, ...).
const MARATHI_WORDS = ["आहे", "आहेत", "आज", "तुम्ही", "का?", "काय", "झाली", "झाला", "घेतली", "घेतले", "आजचा", "कसा", "कशी", "गेला", "नाही", "मला", "तुम्हाला", "आणि", "होते", "केले"];
const HINDI_WORDS = ["है", "हैं", "क्या", "आप", "आपने", "आपकी", "आपका", "नहीं", "मुझे", "और", "था", "थी", "हुआ", "हुई", "रहे", "रही", "गया", "लिया"];
const tokens = (s) => String(s || "").replace(/[।,.!?]/g, " ").split(/\s+/).filter(Boolean);
// "आज" (today) is the same in both, so it never counts.
export function isMarathi(text) {
  const t = tokens(text);
  const mr = t.filter((w) => MARATHI_WORDS.includes(w) && w !== "आज").length;
  const hi = t.filter((w) => HINDI_WORDS.includes(w)).length;
  return mr > 0 && mr > hi;
}
export function isHindi(text) {
  const t = tokens(text);
  const hi = t.filter((w) => HINDI_WORDS.includes(w)).length;
  const mr = t.filter((w) => MARATHI_WORDS.includes(w) && w !== "आज").length;
  return hi > 0 && hi > mr;
}

// Returns { ok: true, say } or { ok: false, reason, say: fallback }.
// `fallback` is the safe written line (the planned bank question).
export function guardSay(say, { lang = "en-IN", fallback = "" } = {}) {
  const text = String(say || "").trim();
  if (!text) return { ok: false, reason: "empty", say: fallback };
  if (wordCount(text) > MAX_SAY_WORDS) return { ok: false, reason: "too_long", say: fallback };
  const script = SCRIPT_RE[lang];
  if (script && !script.test(text)) return { ok: false, reason: "wrong_script", say: fallback };
  // Hindi and Marathi share a script, so check the words too.
  if (lang === "hi-IN" && isMarathi(text)) return { ok: false, reason: "wrong_language", say: fallback };
  if (lang === "mr-IN" && isHindi(text)) return { ok: false, reason: "wrong_language", say: fallback };
  if (lang === "en-IN" && /[^\u0000-\u024F\s\p{P}]/u.test(text)) {
    return { ok: false, reason: "wrong_script", say: fallback };
  }
  if (DOSE_RE.test(text)) return { ok: false, reason: "dose", say: fallback };
  const low = text.toLowerCase();
  if (DISEASES.some((d) => low.includes(d.toLowerCase()))) return { ok: false, reason: "disease", say: fallback };
  if (ROLE_RE.test(text)) return { ok: false, reason: "role", say: fallback };
  return { ok: true, say: calmText(text) };
}
