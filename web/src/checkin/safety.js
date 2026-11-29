// Client check for talk about not wanting to live (spec 1.15 Safety). Pure.
// Same matching as the server (server/src/lib/speechFeatures.js + signals.js):
// Latin entries match whole words, other scripts match the start of a word.
// A negator within 3 words before a phrase ("I don't want to die") cancels it.
// server/test/safetyPath.test.js fails when the two disagree.
//
// Phrases for all 11 languages come from safetyWords.js (generated). They are a
// first draft and NOT reviewed by native speakers.

import { SAFETY } from "./safetyWords.js";

const NEGATORS = new Set(["not", "no", "never", "don't", "dont", "didn't", "didnt", "nahi", "nahin", "नहीं", "नही"]);
const LATIN = /^[a-z0-9']+$/i;

function tokenize(text) {
  return (String(text || "").toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) || [])
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean);
}

function compile(list) {
  return (list || []).map((entry) => {
    const exact = entry.startsWith("=");
    return { tokens: (exact ? entry.slice(1) : entry).toLowerCase().split(/\s+/).filter(Boolean), exact };
  });
}

const COMPILED = Object.fromEntries(Object.entries(SAFETY).map(([lang, list]) => [lang, compile(list)]));

function wordMatches(word, token, exact) {
  if (LATIN.test(token)) return word === token;
  return exact ? word === token : word.startsWith(token);
}

function hitsIn(tokens, entries) {
  let hits = 0;
  for (let i = 0; i < tokens.length; ) {
    let longest = 0;
    for (const e of entries) {
      const n = e.tokens.length;
      if (!n || i + n > tokens.length || n <= longest) continue;
      if (e.tokens.every((t, j) => wordMatches(tokens[i + j], t, e.exact))) longest = n;
    }
    if (longest) {
      const before = tokens.slice(Math.max(0, i - 3), i);
      if (!before.some((w) => NEGATORS.has(w))) hits += 1;
      i += longest;
    } else {
      i += 1;
    }
  }
  return hits;
}

// True when the answer holds a safety phrase, in the native words (this language
// plus English) or in the English translation.
export function detectSafety(text, englishText, lang = "en-IN") {
  const own = COMPILED[lang] || COMPILED["en-IN"];
  const en = COMPILED["en-IN"];
  const native = tokenize(text);
  if (hitsIn(native, own) > 0 || (own !== en && hitsIn(native, en) > 0)) return true;
  return Boolean(englishText) && englishText !== text && hitsIn(tokenize(englishText), en) > 0;
}
