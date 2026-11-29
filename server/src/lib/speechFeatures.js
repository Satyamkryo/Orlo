// Speaking-style features from the words and the timing of a check-in
// (spec 1.15 B). Pure: no Express, no file access, no network. Works with or
// without a Sarvam key. "Tone" here means words and timing, never the sound
// of the voice.
//
// A feature that cannot be measured is null, never 0: a missing number must not
// look like "said nothing" to the baseline.

import { styleLists } from "./toneLexicon.js";

export function tokenize(text) {
  return (String(text || "").toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) || []).map((w) => w.replace(/^'+|'+$/g, "")).filter(Boolean);
}

const LATIN = /^[a-z0-9']+$/i;

function wordMatches(word, entryToken, exact) {
  if (LATIN.test(entryToken)) return word === entryToken;
  return exact ? word === entryToken : word.startsWith(entryToken);
}

// Counts non-overlapping occurrences of the entries (words or phrases) in the tokens.
export function countEntries(tokens, entries) {
  return findEntries(tokens, entries).length;
}

// Same matching, returning where each occurrence starts: [{ start, length }].
export function findEntries(tokens, entries) {
  const found = [];
  for (let i = 0; i < tokens.length; ) {
    let hit = 0;
    for (const e of entries) {
      const n = e.tokens.length;
      if (n === 0 || i + n > tokens.length || n <= hit) continue;
      let ok = true;
      for (let j = 0; j < n; j++) {
        if (!wordMatches(tokens[i + j], e.tokens[j], e.exact)) {
          ok = false;
          break;
        }
      }
      if (ok) hit = n;
    }
    if (hit) {
      found.push({ start: i, length: hit });
      i += hit;
    } else {
      i += 1;
    }
  }
  return found;
}

// Turns that count as open answers: spoken or typed, not the medicine yes/no.
export function isOpenTurn(turn) {
  return Boolean(turn) && turn.questionId !== "ask_med" && turn.inputMethod !== "button";
}

function sentences(text) {
  return String(text || "")
    .split(/[.!?।\n]+/)
    .map((s) => tokenize(s))
    .filter((t) => t.length >= 4);
}

function jaccard(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const w of A) if (B.has(w)) inter += 1;
  return inter / (A.size + B.size - inter || 1);
}

// Sentences repeated (or nearly) inside one check-in.
export function countRepeats(texts) {
  const seen = [];
  let repeats = 0;
  for (const text of texts) {
    for (const s of sentences(text)) {
      if (seen.some((p) => (p.length >= 6 && s.length >= 6 ? jaccard(p, s) >= 0.8 : p.join(" ") === s.join(" ")))) repeats += 1;
      else seen.push(s);
    }
  }
  return repeats;
}

function mean(values) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

const round = (v, d) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

function viewStats(tokens, listSets) {
  const sum = (key) => listSets.reduce((n, lists) => n + countEntries(tokens, lists[key]), 0);
  return {
    words: tokens.length,
    self: sum("self"),
    neg: sum("neg"),
    pos: sum("pos"),
    abs: sum("abs"),
    min: sum("min"),
    social: sum("social"),
    future: sum("future"),
    hedge: sum("hedge"),
    engage: sum("engage"),
  };
}

export function emptyFeatures() {
  return {
    wordsPerAnswer: null, speechRate: null, responseLatency: null, pausesPerAnswer: null,
    silences: null, retries: null, noAnswerRate: null, lexicalVariety: null, selfFocus: null,
    negativeWords: null, positiveWords: null, absolutistWords: null, minimisingPhrases: null,
    socialMentions: null, futureTalk: null, hedging: null, repetition: null, engagement: null,
  };
}

export function computeFeatures(turns, { language = "en-IN" } = {}) {
  const f = emptyFeatures();
  const all = Array.isArray(turns) ? turns : [];

  if (all.length === 0) return f;
  const open = all.filter(isOpenTurn);

  // Behaviour counts come from every turn, including the medicine questions.
  const silenceCounts = all.map((t) => t.silences).filter((n) => Number.isFinite(n));
  if (silenceCounts.length) f.silences = silenceCounts.reduce((a, b) => a + b, 0);
  f.retries = all.reduce((n, t) => n + (Number.isFinite(t.retries) ? t.retries : 0), 0);

  // Timing, per spoken answer.
  const spoken = all.filter((t) => t.inputMethod === "voice" || t.inputMethod === undefined);
  f.responseLatency = round(mean(spoken.map((t) => t.latencySeconds)), 1);
  f.pausesPerAnswer = round(mean(spoken.map((t) => t.pauses)), 1);

  if (open.length === 0) return f;

  const answered = open.filter((t) => String(t.transcript || "").trim());
  f.noAnswerRate = round((open.length - answered.length) / open.length, 2);
  if (answered.length === 0) return f;

  const nativeTexts = answered.map((t) => t.transcript);
  const wordCounts = nativeTexts.map((t) => tokenize(t).length);
  f.wordsPerAnswer = round(mean(wordCounts), 1);

  let spokenWords = 0;
  let spokenSeconds = 0;
  answered.forEach((t, i) => {
    if (Number.isFinite(t.speechSeconds) && t.speechSeconds > 0.5) {
      spokenWords += wordCounts[i];
      spokenSeconds += t.speechSeconds;
    }
  });
  if (spokenSeconds > 0) f.speechRate = round(spokenWords / spokenSeconds, 2);

  const english = styleLists("en-IN");
  const native = styleLists(language);
  const nativeTokens = tokenize(nativeTexts.join(" . "));
  const a = viewStats(nativeTokens, language === "en-IN" ? [english] : [native, english]);
  // The English translation (Sarvam) lets the English lists cover every language.
  const englishTexts = answered.map((t) => t.englishTranscript || t.transcript);
  const differs = answered.some((t) => t.englishTranscript && t.englishTranscript !== t.transcript);
  const b = differs ? viewStats(tokenize(englishTexts.join(" . ")), [english]) : null;
  const pick = (key) => (b ? Math.max(a[key], b[key]) : a[key]);
  const pickRatio = (key) => {
    const ra = a.words ? a[key] / a.words : 0;
    const rb = b && b.words ? b[key] / b.words : 0;
    return Math.max(ra, rb);
  };

  f.negativeWords = pick("neg");
  f.positiveWords = pick("pos");
  f.minimisingPhrases = pick("min");
  f.socialMentions = pick("social");
  f.futureTalk = pick("future");
  f.hedging = pick("hedge");
  f.engagement = pick("engage");
  f.selfFocus = round(pickRatio("self"), 3);
  f.absolutistWords = round(pickRatio("abs"), 3);

  if (nativeTokens.length >= 15) f.lexicalVariety = round(new Set(nativeTokens).size / nativeTokens.length, 2);
  f.repetition = countRepeats(nativeTexts);
  return f;
}

// How many of these check-ins (oldest first) hold an answer that repeats one
// given on another day: the same story told as if it were new (spec 1.15 B).
// Only long answers count, so "No, stayed home" on two days is not a repeat.
export function repeatedStoryDays(checkins) {
  const stories = (checkins || []).map((c) =>
    ((c && c.turns) || [])
      .filter(isOpenTurn)
      .map((t) => tokenize(t.englishTranscript || t.transcript))
      .filter((tok) => tok.length >= 8)
  );
  const days = new Set();
  for (let i = 0; i < stories.length; i++) {
    for (let j = i + 1; j < stories.length; j++) {
      if (stories[i].some((a) => stories[j].some((b) => jaccard(a, b) >= 0.7))) {
        days.add(i);
        days.add(j);
      }
    }
  }
  return days.size;
}
