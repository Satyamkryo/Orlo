// Reminder questions (spec 2.25). When the family saves a reminder, Orlo drafts
// 3-4 short, kind questions about it in the loved one's language, so the daily
// talk (Prompt 1 agent) can ask about more than "did you do it".
//
// Shape: reminder.questions = [{ id: "q1", text, lang, by: "sarvam"|"template" }].
// Nothing else on the reminder changes. Generation never blocks the save: the
// profile route answers first and this module writes back with updateDb.
//
// No key or any failure: hand-written templates (en-IN + hi-IN; other languages
// fall back to the English text, tagged en-IN, exactly like /api/script's
// fallback-en). Every line, sarvam or template, passes safeCopy.js.

import { updateDb } from "./store.js";
import { chat } from "./sarvam.js";
import { copyProblems } from "./safeCopy.js";

export const QUESTION_COUNT = 4;

export const LANG_NAMES = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "bn-IN": "Bengali",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "gu-IN": "Gujarati",
  "pa-IN": "Punjabi",
  "od-IN": "Odia",
};

// {label} is the family's reminder label ("Evening walk"). No doses, no
// disease names, nothing that sounds like advice; Orlo only asks.
const TEMPLATES = {
  medicine: {
    "en-IN": [
      "Did you take your {label} today?",
      "How did you feel after taking it?",
      "Was it hard to remember today?",
      "Did someone remind you about it?",
    ],
    "hi-IN": [
      "क्या आपने आज अपनी {label} ली?",
      "इसे लेने के बाद आपको कैसा लगा?",
      "क्या आज इसे याद रखना मुश्किल लगा?",
      "क्या किसी ने आपको इसकी याद दिलाई?",
    ],
  },
  water: {
    "en-IN": [
      "Did you drink enough water today?",
      "Did you keep water near you?",
      "How many glasses did you have?",
    ],
    "hi-IN": [
      "क्या आज आपने पर्याप्त पानी पिया?",
      "क्या पानी आपके पास रखा था?",
      "आज आपने कितने गिलास पानी पिया?",
    ],
  },
  meal: {
    "en-IN": [
      "Did you have your {label}?",
      "Did you enjoy it?",
      "Did you eat enough?",
      "Did someone eat with you?",
    ],
    "hi-IN": [
      "क्या आपने {label} खाया?",
      "क्या आपको अच्छा लगा?",
      "क्या आपने पेट भर खाया?",
      "क्या किसी ने आपके साथ खाया?",
    ],
  },
  walk: {
    "en-IN": [
      "Did you go for your walk?",
      "How did your legs feel?",
      "Did someone go with you?",
      "Did you enjoy being outside?",
    ],
    "hi-IN": [
      "क्या आज आप टहलने गए?",
      "आपके पैरों को कैसा लगा?",
      "क्या कोई आपके साथ गया था?",
      "क्या बाहर जाकर अच्छा लगा?",
    ],
  },
  exercise: {
    "en-IN": [
      "Did you do your {label} today?",
      "How did your body feel?",
      "Did someone join you?",
    ],
    "hi-IN": [
      "क्या आज आपने {label} किया?",
      "आपके शरीर को कैसा लगा?",
      "क्या कोई आपके साथ था?",
    ],
  },
  sugar_check: {
    "en-IN": [
      "Did you check your sugar today?",
      "Was someone there to help?",
      "Are you feeling okay now?",
    ],
    "hi-IN": [
      "क्या आज आपने शुगर जांची?",
      "क्या उस समय कोई पास था?",
      "क्या अब आप ठीक महसूस कर रहे हैं?",
    ],
  },
  bp_check: {
    "en-IN": [
      "Did you check your BP today?",
      "Was someone there to help?",
      "Are you feeling okay now?",
    ],
    "hi-IN": [
      "क्या आज आपने बीपी जांचा?",
      "क्या उस समय कोई पास था?",
      "क्या अब आप ठीक महसूस कर रहे हैं?",
    ],
  },
  appointment: {
    "en-IN": [
      "Is your {label} still on?",
      "Do you know how you will get there?",
      "Is someone going with you?",
    ],
    "hi-IN": [
      "क्या आपकी {label} अभी तय है?",
      "क्या पता है वहाँ कैसे जाएँगे?",
      "क्या कोई साथ जाएगा?",
    ],
  },
  call: {
    "en-IN": [
      "Did you call {label}?",
      "Did you have a nice talk?",
      "Will you talk again tomorrow?",
    ],
    "hi-IN": [
      "क्या आपने {label} को फ़ोन किया?",
      "क्या अच्छी बात हुई?",
      "क्या कल फिर बात करेंगे?",
    ],
  },
  custom: {
    "en-IN": [
      "Did you manage your {label} today?",
      "How did it go?",
      "Did someone help you?",
    ],
    "hi-IN": [
      "क्या आज आपका {label} हो गया?",
      "यह कैसा रहा?",
      "क्या किसी ने मदद की?",
    ],
  },
};

function fillLabel(text, label) {
  const name = (label || "").trim() || "it";
  return text.split("{label}").join(name);
}

// Template questions for one reminder. Falls back to the English text (tagged
// en-IN) for languages without a reviewed table, like /api/script fallback-en.
export function templateQuestions(reminder, lang) {
  const table = TEMPLATES[reminder.type] || TEMPLATES.custom;
  const texts = table[lang] || table["en-IN"];
  const actual = table[lang] ? lang : "en-IN";
  return texts.map((t, i) => ({
    id: `q${i + 1}`,
    text: fillLabel(t, reminder.label),
    lang: actual,
    by: "template",
  }));
}

// A generated line is usable when it is short, a real question, and safe.
export function cleanQuestion(text, lang) {
  if (typeof text !== "string") return null;
  const t = text.trim().replace(/^["“”']+|["“”']+$/g, "").trim();
  if (t.length < 3 || !/\?\s*$/.test(t)) return null;
  if (copyProblems(t, lang).length > 0) return null;
  return t;
}

// Which reminders need fresh questions after a profile save.
export function needsQuestions(newList, oldList, langChanged) {
  const oldById = new Map((oldList || []).map((r) => [r.id, r]));
  const out = [];
  for (const r of newList || []) {
    const old = oldById.get(r.id);
    if (!old) {
      out.push(r);
      continue;
    }
    if (langChanged) {
      out.push(r);
      continue;
    }
    if (old.label !== r.label || old.type !== r.type || (old.note || "") !== (r.note || "")) {
      out.push(r);
    }
  }
  return out;
}

function promptFor(reminders, language) {
  const name = LANG_NAMES[language] || "English";
  const items = reminders
    .map(
      (r) =>
        `- id "${r.id}", type ${r.type}, label "${(r.label || "").slice(0, 60)}"` +
        (r.note ? `, note "${String(r.note).slice(0, 80)}"` : "")
    )
    .join("\n");
  return [
    {
      role: "system",
      content:
        `You write short, kind check-in questions in ${name} for an elderly loved one in India. ` +
        "Everyday words, one thing at a time. No medical terms, no doses, no disease names, no advice. " +
        'Reply with JSON only: {"questions": {"<id>": ["q1", "q2", "q3", "q4"]}}.',
    },
    {
      role: "user",
      content:
        `Write ${QUESTION_COUNT} short spoken questions for each reminder below, in ${name}. ` +
        "Each question is at most 12 words and ends with a question mark.\n" +
        items,
    },
  ];
}

function parseQuestionsResponse(text, reminders) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const map = (data && data.questions) || null;
  if (!map || typeof map !== "object") return null;
  const out = {};
  for (const r of reminders) {
    const list = Array.isArray(map[r.id]) ? map[r.id] : null;
    if (!list) return null;
    out[r.id] = list;
  }
  return out;
}

// One chat call for all reminders that need questions. Invalid or missing
// lines fall back to templates per reminder. Never throws.
export async function generateForReminders(reminders, { language = "en-IN" } = {}) {
  const byId = {};
  for (const r of reminders) byId[r.id] = templateQuestions(r, language);
  if (reminders.length === 0) return byId;
  let parsed = null;
  try {
    const { text } = await chat(promptFor(reminders, language), {
      temperature: 0.3,
      maxTokens: 400,
      json: true,
    });
    parsed = parseQuestionsResponse(text, reminders);
  } catch (err) {
    // KEY_NOT_SET / LIMIT_REACHED are quiet: templates are the plan.
    // PROVIDER_ERROR was already logged once inside chat().
    parsed = null;
  }
  if (!parsed) return byId;
  for (const r of reminders) {
    const cleaned = parsed[r.id].map((t) => cleanQuestion(t, language)).filter(Boolean);
    if (cleaned.length >= 3) {
      byId[r.id] = cleaned.slice(0, QUESTION_COUNT).map((text, i) => ({
        id: `q${i + 1}`,
        text,
        lang: language,
        by: "sarvam",
      }));
    }
  }
  return byId;
}

// Background work after PUT /api/profile: generate questions for added,
// changed, or re-languaged reminders and write them back. Never throws and
// never touches anything else on the reminder. Logs ids and counts only.
export async function ensureReminderQuestions({ oldProfile, newProfile } = {}) {
  try {
    const language = (newProfile && newProfile.language) || "en-IN";
    const langChanged = Boolean(oldProfile) && oldProfile.language !== language;
    const needed = needsQuestions(newProfile && newProfile.reminders, oldProfile && oldProfile.reminders, langChanged);
    if (needed.length === 0) return;
    const made = await generateForReminders(needed, { language });
    await updateDb((current) => {
      const list = (current.profile && current.profile.reminders) || [];
      return {
        ...current,
        profile: {
          ...current.profile,
          reminders: list.map((r) => {
            const fresh = made[r.id];
            if (!fresh) return r;
            // The family edited it again while we were generating: leave it.
            const want = needed.find((n) => n.id === r.id);
            if (!want || want.label !== r.label || want.type !== r.type || (want.note || "") !== (r.note || "")) return r;
            return { ...r, questions: fresh };
          }),
        },
      };
    });
    console.log("[questions] wrote", needed.length, "reminder(s)");
  } catch (err) {
    console.warn("[questions] skipped:", err?.code || err?.message || "error");
  }
}
