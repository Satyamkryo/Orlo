// Per-check-in signals (spec 1.15 A, 2.18). Pure: no Express, no file access,
// no network. Two ways to get the same signals:
//
//   rulesSignals(...)   word lists + timing. Works with no key, always runs.
//   mergePrism(...)     Sarvam Prism probabilities (spec 2.19), used when a
//                       key is set. If Prism fails, the rules signals stay.
//
// The model labels; code decides. These are labels and probabilities only.
// Whether to tell the family is decided in patterns.js, against the person's
// own baseline. Nothing here names a disease.

import { tokenize, countEntries, findEntries } from "./speechFeatures.js";
import { emotionLists, EMOTION_KEYS } from "./emotionLexicon.js";
import { styleLists } from "./toneLexicon.js";
import { detectPain } from "./extract.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// Word-list "probability": one hit is a firm label, two or more are firmer.
// Both pass the 0.80 alert threshold on purpose: a crisp word is crisp.
const fromCount = (n) => (n >= 2 ? 0.92 : n === 1 ? 0.82 : 0);

const NEGATORS = new Set(["not", "no", "never", "don't", "dont", "didn't", "didnt", "nahi", "nahin", "नहीं", "नही"]);

// Turns the loved one actually spoke or typed (not button taps, not empty).
function spokenTurns(turns) {
  return (Array.isArray(turns) ? turns : []).filter(
    (t) => t && t.inputMethod !== "button" && String(t.transcript || "").trim()
  );
}

// Views of the answers: the native words with this language's lists plus English,
// and the English translation (Sarvam) with the English lists.
function views(turns, language) {
  const spoken = spokenTurns(turns);
  const en = emotionLists("en-IN");
  const own = emotionLists(language);
  const out = [{ tokens: tokenize(spoken.map((t) => t.transcript).join(" . ")), lists: language === "en-IN" ? [en] : [own, en] }];
  if (spoken.some((t) => t.englishTranscript && t.englishTranscript !== t.transcript)) {
    out.push({ tokens: tokenize(spoken.map((t) => t.englishTranscript || t.transcript).join(" . ")), lists: [en] });
  }
  return out;
}

function listCount(vs, key) {
  return Math.max(0, ...vs.map((v) => v.lists.reduce((n, l) => n + countEntries(v.tokens, l[key]), 0)));
}

// A safety phrase counts unless a negator sits within 3 words before it
// ("I don't want to die" is not a safety phrase; "I don't want to live" is its own entry).
function safetyHits(vs) {
  let hits = 0;
  for (const v of vs) {
    for (const l of v.lists) {
      for (const m of findEntries(v.tokens, l.safety)) {
        const before = v.tokens.slice(Math.max(0, m.start - 3), m.start);
        if (!before.some((w) => NEGATORS.has(w))) hits += 1;
      }
    }
  }
  return hits;
}

// True when the text holds a safety phrase. Used by the safety path in patterns and the route.
export function hasSafetyPhrase(turns, language = "en-IN") {
  return safetyHits(views(turns, language)) > 0;
}

// An answer that says "I'm fine / it's nothing" and, in the same answer, describes a problem.
function playingDownTurns(turns, language) {
  const tone = [styleLists("en-IN"), ...(language === "en-IN" ? [] : [styleLists(language)])];
  let n = 0;
  for (const t of spokenTurns(turns)) {
    const tokens = tokenize(`${t.transcript} . ${t.englishTranscript && t.englishTranscript !== t.transcript ? t.englishTranscript : ""}`);
    const minimising = tone.reduce((c, l) => c + countEntries(tokens, l.min), 0) > 0;
    if (!minimising) continue;
    const problem = tone.reduce((c, l) => c + countEntries(tokens, l.neg), 0) > 0 || detectPain(t.transcript).pain || detectPain(t.englishTranscript || "").pain;
    if (problem) n += 1;
  }
  return n;
}

// The phrase that drove the strongest feeling signal, in the loved one's own words
// (the English line when there is one), for the family's "How {parent} sounded" card.
// Only ever shown on the family screen, next to what it is based on.
const QUOTE_ORDER = ["lonely", "hopeless", "sad", "worried", "scared", "irritable", "bored", "burden", "poorSleep"];

function pickQuote(turns, language) {
  const en = emotionLists("en-IN");
  const own = language === "en-IN" ? [en] : [emotionLists(language), en];
  const turnHits = (t, key) =>
    own.reduce((n, l) => n + countEntries(tokenize(t.transcript), l[key]), 0) +
    (t.englishTranscript && t.englishTranscript !== t.transcript ? countEntries(tokenize(t.englishTranscript), en[key]) : 0);
  for (const key of QUOTE_ORDER) {
    for (const t of spokenTurns(turns)) {
      if (turnHits(t, key) > 0) {
        const text = String(t.englishTranscript || t.transcript).trim().replace(/\s+/g, " ");
        return { about: key === "burden" ? "feeling like a burden" : key === "poorSleep" ? "sleep" : key, text: text.length > 140 ? `${text.slice(0, 137)}...` : text };
      }
    }
  }
  return null;
}

export function emptySignals() {
  return {
    quote: null,
    mood: null,
    energy: null,
    emotions: Object.fromEntries(EMOTION_KEYS.map((k) => [k, 0])),
    playingDown: 0,
    burdenTalk: 0,
    safetyConcern: 0,
    sleep: null,
    sleepPoor: 0,
    offTopic: null,
    timeConfusion: null,
  };
}

// Signals from word lists and features. Always available; lower quality than Prism.
export function rulesSignals(turns, features = {}, { language = "en-IN" } = {}) {
  const s = emptySignals();
  if (spokenTurns(turns).length === 0) return s;
  const vs = views(turns, language);
  s.quote = pickQuote(turns, language);

  for (const k of EMOTION_KEYS) s.emotions[k] = fromCount(listCount(vs, k));
  s.burdenTalk = fromCount(listCount(vs, "burden"));
  s.safetyConcern = safetyHits(vs) > 0 ? 0.9 : 0;
  s.playingDown = fromCount(playingDownTurns(turns, language));

  const poor = listCount(vs, "poorSleep");
  const good = listCount(vs, "goodSleep");
  s.sleepPoor = fromCount(poor);
  s.sleep = poor > 0 && poor >= good ? 0 : good > 0 ? 2 : null;

  const tired = listCount(vs, "tired");
  const lively = listCount(vs, "lively");
  s.energy = tired > 0 && tired >= lively ? (tired >= 2 ? 0.6 : 1.2) : lively > 0 ? 2.8 : 2;

  // Mood: start at "okay", pull down for each worrying feeling, up for good ones,
  // and nudge by the balance of complaint and positive words.
  const negFeelings = ["lonely", "sad", "worried", "scared", "irritable", "hopeless"].filter((k) => s.emotions[k] >= 0.8).length;
  const posFeelings = ["content", "grateful"].filter((k) => s.emotions[k] >= 0.8).length;
  const balance = clamp(((features.positiveWords || 0) - (features.negativeWords || 0)) * 0.15, -0.5, 0.5);
  const hopeless = s.emotions.hopeless >= 0.8 ? 0.5 : 0;
  s.mood = round(clamp(2 + posFeelings * 0.5 - negFeelings * 0.75 - hopeless + balance, 0, 4), 1);
  return s;
}

// ---------------------------------------------------------------- Prism

export const PRISM_MODEL = "sarvam-prism";

const EMOTION_QUESTIONS = {
  lonely: "Do they say or suggest they feel lonely, or that nobody comes to see them or talk to them?",
  sad: "Do they sound sad or low?",
  worried: "Do they sound worried or anxious about something?",
  irritable: "Do they sound irritable, angry or fed up?",
  scared: "Do they sound afraid or scared?",
  hopeless: "Do they say or suggest things feel pointless or that nothing will get better?",
  content: "Do they sound content, happy or at ease?",
  grateful: "Do they express gratitude or feeling blessed?",
  bored: "Do they say they are bored or have nothing to do?",
};

// One request for the whole check-in: only type, instructions and criteria are
// allowed per question. Everything is a label with a probability, never text.
export function prismQuestions() {
  const q = {
    mood: { type: "score", instructions: "Overall mood in these answers.", criteria: ["very low", "low", "okay", "good", "very good"] },
    energy: { type: "score", instructions: "How much energy do they describe having?", criteria: ["exhausted", "tired", "normal", "lively"] },
    playingDown: { type: "noul", instructions: "Do they say they are fine or that it is nothing while also describing a problem, such as pain or poor sleep?" },
    burdenTalk: { type: "noul", instructions: "Do they say they are a burden to others, or that there is no use in them?" },
    safetyConcern: { type: "noul", instructions: "Do they talk about not wanting to live, wishing to be dead, or hurting themselves?" },
    sleepPoor: { type: "noul", instructions: "Do they say they slept badly or could not sleep?" },
    offTopic: { type: "noul", instructions: "Is the answer unrelated to what Orlo asked?" },
    timeConfusion: { type: "noul", instructions: "Do they mix up the day or time of a meal or event, for example calling this morning's meal last night's dinner?" },
    sleepQuality: {
      type: "choice",
      instructions: "How did they sleep last night?",
      criteria: { not_mentioned: "Sleep is not mentioned", poor: "Slept badly or little", okay: "Slept so-so", good: "Slept well" },
    },
    ateWell: {
      type: "choice",
      instructions: "How did they say they ate?",
      criteria: { not_mentioned: "Eating is not mentioned", ate_well: "Ate a normal meal", ate_little: "Ate little, skipped a meal or was not hungry" },
    },
    wentOut: {
      type: "choice",
      instructions: "Did they go out of the house?",
      criteria: { not_mentioned: "Not mentioned", went_out: "Went out", stayed_in: "Stayed home" },
    },
    metPeople: {
      type: "choice",
      instructions: "Did they meet or talk with anyone in person?",
      criteria: { not_mentioned: "Not mentioned", met_people: "Met or talked with someone", met_no_one: "Saw nobody" },
    },
    painSite: {
      type: "choice",
      instructions: "Where do they say they have pain?",
      criteria: {
        none: "No pain mentioned",
        knee: "Knee or leg joints",
        back: "Back or waist",
        head: "Head",
        chest: "Chest",
        stomach: "Stomach",
        other: "Any other pain",
      },
    },
  };
  for (const k of EMOTION_KEYS) q[`emotion_${k}`] = { type: "noul", instructions: EMOTION_QUESTIONS[k] };
  return q;
}

// The state Prism reads: the questions Orlo asked and what they answered.
export function prismState(turns, { language = "en-IN", situations = [] } = {}) {
  const answers = spokenTurns(turns).map((t) => {
    const a = { q: String(t.prompt || t.questionId || ""), native: String(t.transcript) };
    if (t.englishTranscript && t.englishTranscript !== t.transcript) a.english = String(t.englishTranscript);
    return a;
  });
  return { language, situations: Array.isArray(situations) ? situations : [], answers };
}

const noul = (a) => (a && a.type === "noul" && Number.isFinite(a.noul) ? round(clamp(a.noul, 0, 1)) : null);
const score = (a, max) => (a && a.type === "score" && Number.isFinite(a.score) ? round(clamp(a.score, 0, max), 1) : null);
const probOf = (a, key) => (a && a.type === "choice" && a.probabilities && Number.isFinite(a.probabilities[key]) ? a.probabilities[key] : 0);

const DECISIVE = 0.8;

// Combines Prism answers with the rules signals. A value Prism did not return
// keeps its rules value. Returns null when Prism gave nothing usable.
export function mergePrism(rules, answers) {
  if (!answers || typeof answers !== "object") return null;
  const signals = { ...rules, emotions: { ...rules.emotions } };
  let used = 0;
  const take = (v, set) => {
    if (v !== null) {
      set(v);
      used += 1;
    }
  };
  take(score(answers.mood, 4), (v) => (signals.mood = v));
  take(score(answers.energy, 3), (v) => (signals.energy = v));
  for (const k of EMOTION_KEYS) take(noul(answers[`emotion_${k}`]), (v) => (signals.emotions[k] = v));
  for (const k of ["playingDown", "burdenTalk", "offTopic", "timeConfusion"]) take(noul(answers[k]), (v) => (signals[k] = v));
  // A safety flag from the word lists is never removed; Prism may only add to it.
  take(noul(answers.safetyConcern), (v) => (signals.safetyConcern = Math.max(rules.safetyConcern || 0, v)));
  take(noul(answers.sleepPoor), (v) => (signals.sleepPoor = v));

  const sleep = answers.sleepQuality;
  if (sleep && sleep.type === "choice") {
    used += 1;
    if (probOf(sleep, "poor") >= DECISIVE) signals.sleep = 0;
    else if (probOf(sleep, "good") >= DECISIVE) signals.sleep = 2;
    else if (probOf(sleep, "okay") >= DECISIVE) signals.sleep = 1;
    else if (probOf(sleep, "not_mentioned") >= DECISIVE) signals.sleep = null;
  }
  if (used === 0) return null;

  // Record fields Prism is sure about; everything else keeps the word-list value.
  const patch = {};
  const decide = (ans, key, yes, no) => {
    if (!ans || ans.type !== "choice") return;
    if (probOf(ans, yes) >= DECISIVE) patch[key] = true;
    else if (probOf(ans, no) >= DECISIVE) patch[key] = false;
  };
  decide(answers.ateWell, "ateWell", "ate_well", "ate_little");
  decide(answers.wentOut, "wentOut", "went_out", "stayed_in");
  decide(answers.metPeople, "metPeople", "met_people", "met_no_one");
  const pain = answers.painSite;
  if (pain && pain.type === "choice") {
    if (probOf(pain, "none") >= DECISIVE) patch.pain = [];
    else {
      const site = Object.keys(pain.probabilities || {}).find((k) => k !== "none" && pain.probabilities[k] >= DECISIVE);
      if (site) patch.pain = [{ bodyPart: site === "other" ? "body" : site, words: "" }];
    }
  }
  if (signals.mood !== null) patch.mood = signals.mood < 1.5 ? "low" : "ok";
  return { signals, patch };
}

// Applies Prism's record patch to the word-list record. The word lists keep the
// medicines the loved one confirmed, every urgent flag, the meal text and timing.
export function applyRecordPatch(rulesRecord, patch) {
  const record = { ...rulesRecord };
  for (const k of ["ateWell", "wentOut", "metPeople", "mood"]) if (k in patch) record[k] = patch[k];
  // The walk answer is what the loved one said yes or no to; Prism can't undo it.
  if (rulesRecord.walked === true || rulesRecord.walked === false) record.wentOut = rulesRecord.wentOut;
  if ("pain" in patch) {
    // Keep the loved one's own words when the word lists found the same part of the body.
    record.pain = patch.pain.map((p) => {
      const same = (rulesRecord.pain || []).find((r) => String(r.bodyPart || "").toLowerCase() === p.bodyPart);
      return { bodyPart: p.bodyPart, words: same ? same.words : p.words };
    });
  }
  return record;
}
