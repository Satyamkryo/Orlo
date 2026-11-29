// Client-side answer understanding for instant branching in the check-in.
// Pure: no React, no I/O. YES, NO, URGENT, NOT_URGENT and MEDICAL must hold
// exactly the entries of server/src/lib/lexicon.js, and the matching rules are
// mirrored in server/src/lib/extract.js (server/test/understand.test.js checks
// both). The client sends the confirmed medicine answer as `taken`
// and the server saves it, so the record matches what the parent confirmed.

import { MORE } from "./wordsMore.js";

// NFC, lowercase, "n't" -> " not", chandrabindu -> anusvara (so "हाँ" and
// "हां" match), punctuation and Devanagari danda stripped, spaces collapsed.
export function normalizeAnswer(text) {
  return String(text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/n't\b/g, " not")
    .replace(/\u0901/g, "\u0902")
    .replace(/[?!.,;:"“”'()\u0964\u0965]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function prepare(list) {
  return [...new Set(list.map(normalizeAnswer).filter(Boolean))];
}

export const YES = prepare([
  "yes", "yeah", "yep", "took", "taken", "done", "had it", "ok", "okay",
  "right", "correct", "sure",
  "हाँ", "हां", "हा", "जी", "जी हां", "सही", "सही है", "बिल्कुल", "हो गया",
  "ले ली", "ले लिया", "ले लिया है", "खा ली", "खा लिया", "ठीक",
  // Tag particle "ना" ("I took it, didn't I"): outscores the bare "ना".
  "ले ली ना", "ले लिया ना",
  "haan", "han", "ji", "le li", "le liya", "kha li", "theek", "thik",
  "le li na", "le liya na",
  ...MORE.YES,
]);

export const NO = prepare([
  "no", "not", "didn't", "didnt", "did not", "don't", "dont", "do not",
  "forgot", "haven't", "havent", "have not", "missed", "not yet", "never",
  "नहीं", "नही", "ना", "भूल", "भूल गई", "भूल गया", "अभी नहीं", "जी नहीं", "गलत",
  // Polite refusals: outscore the "जी"/"ji" counted as yes.
  "नहीं जी", "ना जी",
  "nahi", "nahin", "na", "bhool", "abhi nahi", "ji nahi",
  "nahi ji", "nahin ji", "na ji",
  ...MORE.NO,
]);

export const URGENT = prepare([
  "fell", "fall", "fallen", "chest pain", "can't breathe", "cant breathe",
  "breathless", "dizzy", "fainted", "blood", "unconscious", "hospital", "ambulance",
  // Inflections: Latin entries match whole words, so "fall" misses "falling".
  "falling", "falls", "breathlessness", "dizziness", "fainting", "bleeding",
  "hospitalised", "hospitalized",
  "गिर", "गिर गई", "गिर गया", "सीने में दर्द", "छाती में दर्द", "सांस", "चक्कर", "बेहोश", "खून",
  "gir gayi", "gir gaya", "seene mein dard", "saans", "chakkar", "behosh",
  ...MORE.URGENT,
]);

// Everyday phrases that contain an urgent word but are not an emergency
// (common in Sarvam's English translation of medicine answers).
export const NOT_URGENT = prepare([
  "blood pressure", "blood sugar", "blood test", "blood report",
  "fall asleep", "fell asleep", "falling asleep", "fallen asleep", "falls asleep",
  ...MORE.NOT_URGENT,
]);

export const MEDICAL = prepare([
  "should i take", "can i take", "extra tablet", "double dose",
  "stop the medicine", "stop taking", "change medicine",
  "कितनी गोली", "दवा बदल", "दवा बंद", "दो गोली",
  "kitni goli", "dawa badal", "dawai band", "do goli",
  ...MORE.MEDICAL,
]);

// Letters, vowel signs/viramas and digits in any script. Kept as a plain
// character test (no regex lookbehind) so older mobile Safari can parse it.
const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;

// A phrase only counts when it is not part of a longer word: "na" does not
// match inside "खाना" or "khana", "no" not inside "know", "ok" not in "took".
export function hasPhrase(hay, phrase) {
  let from = 0;
  for (;;) {
    const at = hay.indexOf(phrase, from);
    if (at < 0) return false;
    const before = at > 0 ? hay[at - 1] : "";
    const after = hay[at + phrase.length] || "";
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true;
    from = at + 1;
  }
}

// Tag particle "ना"/"na" ("I took it, didn't I"): when it sits right after a
// yes phrase and ends the answer (or another yes phrase follows), it is not a
// refusal. "हाँ ना", "खा ली ना", "हो गया ना", "haan na" read as yes.
const TAG_PARTICLES = ["ना", "na"];

function endsWithPhrase(text, list) {
  return list.some((w) => text === w || text.endsWith(" " + w));
}

function startsWithPhrase(text, list) {
  return list.some((w) => text === w || text.startsWith(w + " "));
}

export function dropTagParticles(hay, yesList = YES) {
  const toks = hay.split(" ").filter(Boolean);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (TAG_PARTICLES.includes(t) && out.length > 0) {
      const rest = toks.slice(i + 1).join(" ");
      if (endsWithPhrase(out.join(" "), yesList) && (!rest || startsWithPhrase(rest, yesList))) {
        continue;
      }
    }
    out.push(t);
  }
  return out.join(" ");
}

function classifyOne(text) {
  const hay = dropTagParticles(normalizeAnswer(text));
  if (!hay) return "unclear";
  const yes = YES.filter((w) => hasPhrase(hay, w)).length;
  const no = NO.filter((w) => hasPhrase(hay, w)).length;
  if (yes > no) return "yes";
  if (no > yes) return "no";
  return "unclear";
}

// Native transcript first; the English translation (Sarvam) is the fallback
// for languages and phrasings the lists don't cover.
export function classifyYesNo(text, englishText) {
  const native = classifyOne(text);
  if (native !== "unclear") return native;
  if (englishText && normalizeAnswer(englishText) !== normalizeAnswer(text)) {
    return classifyOne(englishText);
  }
  return "unclear";
}

// Any script other than Latin (Devanagari, Bengali, Tamil, ...).
const NON_LATIN = /[^\u0000-\u024F]/;

// Urgent words in any Indian script stay substring matches: a false alarm is safer than
// a missed fall ("गिर" must match "गिरी" and "गिर गई"). Latin-script words
// (English and Hinglish) match whole words only, after removing NOT_URGENT
// phrases, so "rainfall", "blood pressure" and "fall asleep" stay quiet.
export function detectUrgent(text, englishText) {
  const found = [];
  for (const t of [text, englishText]) {
    let hay = normalizeAnswer(t);
    if (!hay) continue;
    for (const p of NOT_URGENT) hay = hay.split(p).join(" ");
    for (const w of URGENT) {
      if (found.includes(w)) continue;
      const hit = NON_LATIN.test(w) ? hay.includes(w) : hasPhrase(hay, w);
      if (hit) found.push(w);
    }
  }
  return found;
}

// Medical phrases are multi-word, so substring matching is safe.
function substringHits(list, ...texts) {
  const found = [];
  for (const t of texts) {
    const hay = normalizeAnswer(t);
    if (!hay) continue;
    for (const w of list) {
      if (hay.includes(w) && !found.includes(w)) found.push(w);
    }
  }
  return found;
}

export function detectMedical(text, englishText) {
  return substringHits(MEDICAL, text, englishText).length > 0;
}
