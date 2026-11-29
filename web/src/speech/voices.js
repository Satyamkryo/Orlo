// Picks a female browser voice for a language (spec 1.14). Pure: takes the
// list from speechSynthesis.getVoices(), returns one voice and how good the match is.
//
// level 1: a voice for the language with a known female name
// level 2: any voice for the language that is not a known male voice
// level 3: a female English (en-IN first) voice; only usable for Latin-script text
// level 0: nothing suitable

// Names seen on Chrome, Edge, Windows and Apple devices.
const FEMALE =
  /female|woman|swara|heera|kalpana|neerja|lekha|veena|isha|tanishaa|pallavi|shruti|sapna|sobhana|aarohi|dhwani|gul\b|zira|samantha|karen|tessa|meera|priya|hindi\s*female/i;
const MALE =
  /hemant|ravi\b|prabhat|madhur|bashkar|valluvar|mohan|gagan|midhun|manohar|niranjan|rishi|salman|david|mark\b|daniel|alex\b|fred\b/i;
// Words that mean the voice sounds better (cloud / neural), used only to break ties.
const NATURAL = /natural|neural|online|google|premium|enhanced/i;

// Chrome ships one voice per Indian language called "Google <language name>"
// in the language's own script, and it is a female voice.
const GOOGLE_INDIC = /^google\s+\S*[^\x00-\x7f]/i;

export function isMaleVoice(v) {
  const name = (v && v.name) || "";
  if (/female/i.test(name)) return false;
  return /(^|[^a-z])male\b/i.test(name) || MALE.test(name);
}

export function isFemaleVoice(v) {
  const name = (v && v.name) || "";
  if (isMaleVoice(v)) return false;
  return FEMALE.test(name) || GOOGLE_INDIC.test(name);
}

function parts(tag) {
  const [primary = "", region = ""] = String(tag || "").toLowerCase().replace("_", "-").split("-");
  // Chrome lists Odia as "or"; Sarvam and the profile say "od".
  return { primary: primary === "or" ? "od" : primary, region };
}

export function voicesForLang(voices, lang) {
  const want = parts(lang);
  return (voices || []).filter((v) => v && v.lang && parts(v.lang).primary === want.primary);
}

function rank(list, lang) {
  const want = parts(lang);
  const score = (v) => (NATURAL.test(v.name || "") ? 2 : 0) + (parts(v.lang).region === want.region ? 1 : 0);
  // Stable: highest score wins, ties keep the device's order.
  return list.reduce((top, v) => (score(v) > score(top) ? v : top), list[0]);
}

export function pickFemaleVoice(voices, lang) {
  const forLang = voicesForLang(voices, lang);
  const female = forLang.filter(isFemaleVoice);
  if (female.length) return { voice: rank(female, lang), level: 1 };
  const notMale = forLang.filter((v) => !isMaleVoice(v));
  if (notMale.length) return { voice: rank(notMale, lang), level: 2 };
  const english = voicesForLang(voices, "en-IN").filter(isFemaleVoice);
  if (english.length) return { voice: rank(english, "en-IN"), level: 3 };
  return { voice: null, level: 0 };
}

// True when the text is mostly Latin letters (safe to read with an English voice).
export function isLatinText(text) {
  const letters = String(text || "").match(/\p{L}/gu) || [];
  if (letters.length === 0) return true;
  const latin = letters.filter((c) => /[A-Za-z]/.test(c)).length;
  return latin / letters.length > 0.8;
}
