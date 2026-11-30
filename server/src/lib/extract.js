import {
  YES, NO, URGENT, NOT_URGENT, MEDICAL, SCAM, PAIN, BODY_PARTS,
  ATE_POORLY, ATE_WELL, WENT_OUT, STAYED_IN, LOW_MOOD, NEGATIONS,
} from "./lexicon.js";

// Pipeline per turn (spec 2.8): normalize → urgent → medical → question-specific.

export function normalize(text) {
  return (text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/n't\b/g, " not")
    .replace(/[?!.,;:"“”‘’()\u0964\u0965]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Entries are NFC-normalised too, so "ଡ଼" typed either way still matches.
function hits(hay, words) {
  return words.filter((w) => hay.includes(w.normalize("NFC")));
}

// Yes/no uses a stricter normalization than the other detectors so the saved
// record agrees with the client (web/src/checkin/understand.js): NFC,
// chandrabindu -> anusvara ("हाँ" = "हां"), danda stripped, and whole-phrase
// matching so "ना" does not match inside "खाना" or "no" inside "know".
export function normalizeYesNo(text) {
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

const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;

function hasPhrase(hay, phrase) {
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

const YES_N = [...new Set(YES.map(normalizeYesNo).filter(Boolean))];
const NO_N = [...new Set(NO.map(normalizeYesNo).filter(Boolean))];
const URGENT_N = URGENT.map((raw) => ({ raw, n: normalizeYesNo(raw) })).filter((u) => u.n);
const NOT_URGENT_N = [...new Set(NOT_URGENT.map(normalizeYesNo).filter(Boolean))];

export const TAKEN_VALUES = ["yes", "no", "unclear"];

// Same rule as the client: a tag "ना"/"na" right after a yes phrase, at the
// end of the answer or before another yes phrase, is not a refusal.
const TAG_PARTICLES = ["ना", "na"];

function endsWithPhrase(text, list) {
  return list.some((w) => text === w || text.endsWith(" " + w));
}

function startsWithPhrase(text, list) {
  return list.some((w) => text === w || text.startsWith(w + " "));
}

function dropTagParticles(hay) {
  const toks = hay.split(" ").filter(Boolean);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (TAG_PARTICLES.includes(t) && out.length > 0) {
      const rest = toks.slice(i + 1).join(" ");
      if (endsWithPhrase(out.join(" "), YES_N) && (!rest || startsWithPhrase(rest, YES_N))) {
        continue;
      }
    }
    out.push(t);
  }
  return out.join(" ");
}

export function classifyYesNo(text) {
  const hay = dropTagParticles(normalizeYesNo(text));
  if (!hay) return "unclear";
  const yes = YES_N.filter((w) => hasPhrase(hay, w)).length;
  const no = NO_N.filter((w) => hasPhrase(hay, w)).length;
  if (yes > no) return "yes";
  if (no > yes) return "no";
  return "unclear";
}

// Any script other than Latin (Devanagari, Bengali, Tamil, ...).
const NON_LATIN = /[^\u0000-\u024F]/;

// Same rule as the client (web/src/checkin/understand.js), so the family
// never gets an urgent alert the parent's phone did not show. Devanagari
// words are substring matches ("गिर" catches "गिरी"); Latin words match whole
// words after NOT_URGENT phrases ("blood pressure", "fell asleep") are removed.
// Returns the lexicon entries as written ("can't breathe"), for the alert text.
export function detectUrgent(text) {
  let hay = normalizeYesNo(text);
  if (!hay) return [];
  for (const p of NOT_URGENT_N) hay = hay.split(p).join(" ");
  return URGENT_N
    .filter(({ n }) => (NON_LATIN.test(n) ? hay.includes(n) : hasPhrase(hay, n)))
    .map(({ raw }) => raw);
}

export function detectMedical(text) {
  return hits(normalize(text), MEDICAL).length > 0;
}

// Someone asking for money, OTPs or account details (spec 2.23). Checked in
// both the native transcript and the English translation, like urgent words.
export function detectScam(text) {
  return hits(normalize(text), SCAM).length > 0;
}

export function detectPain(text) {
  const hay = normalize(text);
  if (!hay || hits(hay, PAIN).length === 0) return { pain: false, bodyPart: null };
  const part = BODY_PARTS.find((b) => hay.includes(b.normalize("NFC"))) || "body";
  return { pain: true, bodyPart: part };
}

const NEGATION_TOKENS = NEGATIONS.map((w) => w.normalize("NFC"));

function tokens(hay) {
  return hay.split(" ").filter(Boolean);
}

// A "went out" keyword with a negation within 3 words before it
// ("did not go", "nahi gayi") — or right after it ("gayi nahi") —
// counts as stayed in.
export function detectWentOut(text) {
  const hay = normalize(text);
  if (!hay) return null;
  if (hits(hay, STAYED_IN).length > 0) return false;
  const toks = tokens(hay);
  const seqs = WENT_OUT.map((w) => w.normalize("NFC").split(" "));
  for (let k = 0; k < toks.length; k++) {
    for (const seq of seqs) {
      if (seq.every((w, j) => toks[k + j] === w)) {
        const before = toks.slice(Math.max(0, k - 3), k);
        const after = toks[k + seq.length];
        if (before.some((t) => NEGATION_TOKENS.includes(t)) || NEGATION_TOKENS.includes(after)) {
          return false;
        }
        return true;
      }
    }
  }
  return null;
}

export function detectAteWell(text) {
  const hay = normalize(text);
  if (!hay) return null;
  if (hits(hay, ATE_POORLY).length > 0) return false;
  return true;
}

export function detectMood(text) {
  const hay = normalize(text);
  if (!hay) return null;
  return hits(hay, LOW_MOOD).length > 0 ? "low" : "ok";
}

// "Had rice and dal" -> "rice and dal"; "Just a little rice" -> "a little rice".
export function mealShort(text) {
  const clean = (text || "").trim().replace(/\s+/g, " ");
  const stripped = clean
    .replace(/^just\s+/i, "")
    .replace(/^(i |we )?(had|ate|had only|only had)\s+/i, "");
  return (stripped || clean).slice(0, 80);
}

function pickText(turn) {
  const t = (turn.englishTranscript || turn.transcript || "").trim();
  return t;
}

export function extractTurns(turns = [], profile = {}) {
  const medsById = new Map((profile.medicines || []).map((m) => [m.id, m]));
  const record = {
    medicines: [],
    meal: null,
    ateWell: null,
    wentOut: null,
    metPeople: null,
    pain: [],
    mood: null,
    urgent: false,
    urgentWords: [],
    medicalQuestion: false,
    // Agent data contract (spec 2.23): questions they asked a doctor about,
    // things they asked Orlo to do, and word-list flags. Prompt 2 builds the
    // family alerts and notifications from these.
    askedQuestions: [],
    requests: [],
    flags: {},
    replySecondsAvg: null,
  };
  const remindersById = new Map((profile.reminders || []).map((r) => [r.id, r]));
  let walked = null;
  const seenUrgent = [];
  const replySecs = [];

  for (const turn of turns) {
    const text = pickText(turn);
    // Both the native transcript and the translation, like the client.
    const urgent = [...detectUrgent(turn.transcript), ...detectUrgent(turn.englishTranscript)];
    for (const w of urgent) {
      if (!seenUrgent.includes(w)) seenUrgent.push(w);
    }
    if (detectMedical(text)) {
      record.medicalQuestion = true;
      record.askedQuestions.push({
        text: String(turn.transcript || "").trim().slice(0, 200),
        english: String(turn.englishTranscript || "").trim().slice(0, 200),
      });
    }
    if (detectScam(text) || detectScam(turn.transcript) || detectScam(turn.englishTranscript)) {
      record.flags = { ...record.flags, scam: true };
    }
    if (typeof turn.replySeconds === "number" && Number.isFinite(turn.replySeconds)) {
      replySecs.push(turn.replySeconds);
    }

    switch (turn.questionId) {
      case "ask_med": {
        const known = (turn.medicineId && medsById.get(turn.medicineId)) || null;
        // The answer the parent confirmed (sent by the client) wins. Otherwise
        // native transcript first, then the English translation: the same
        // order as the client (web/src/checkin/understand.js).
        let taken = TAKEN_VALUES.includes(turn.taken) ? turn.taken : null;
        if (!taken) {
          taken = classifyYesNo(turn.transcript);
          if (taken === "unclear") taken = classifyYesNo(turn.englishTranscript);
        }
        record.medicines.push({
          id: turn.medicineId || known?.id || "m1",
          name: known?.name || turn.medicineName || "medicine",
          taken,
        });
        break;
      }
      case "ask_meal": {
        if (text) {
          record.meal = mealShort(text);
          record.ateWell = detectAteWell(text);
        }
        break;
      }
      case "ask_outing": {
        // A fall dominates the answer; don't guess about the outing.
        if (text && urgent.length === 0) {
          const out = detectWentOut(text);
          record.wentOut = out;
          record.metPeople = out;
        }
        break;
      }
      case "ask_rem_done": {
        // "Yes" to "Did you go for your walk?" means they went out today; "no" means
        // they stayed in, unless another answer says they went out.
        const r = turn.reminderId && remindersById.get(turn.reminderId);
        if (r && r.type === "walk" && urgent.length === 0) {
          let said = classifyYesNo(turn.transcript);
          if (said === "unclear") said = classifyYesNo(turn.englishTranscript);
          if (said === "yes") walked = true;
          else if (said === "no" && walked === null) walked = false;
        }
        break;
      }
      case "ask_anything":
      case "ask_feeling": {
        if (text) {
          const { pain, bodyPart } = detectPain(text);
          if (pain) record.pain.push({ bodyPart, words: text.slice(0, 80) });
          record.mood = detectMood(text);
        }
        break;
      }
      default:
        break;
    }
  }

  if (walked !== null) {
    record.walked = walked;
    if (walked || record.wentOut !== true) record.wentOut = walked;
  }
  if (seenUrgent.length > 0) {
    record.urgent = true;
    record.urgentWords = seenUrgent;
  }
  if (replySecs.length > 0) {
    const avg = replySecs.reduce((a, b) => a + b, 0) / replySecs.length;
    record.replySecondsAvg = Math.round(avg * 10) / 10;
  }
  return record;
}
