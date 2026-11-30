// The agent conversation (spec 2.23). Not pure: calls Sarvam chat.
//
// Two model calls, both counted against the daily cap (usage.js):
//   1. planOpening() at check-in start (runs while Orlo says hello):
//      today's opening line + one phrased question per agenda item.
//      Budget 2.5 s; on failure returns null and the client uses bank lines.
//   2. turnReply() after each answer: strict JSON
//      { kind, say, covers, next, done } (+ showCall for call requests).
//      Budget 2 s; on failure returns null (no visible delay: the client
//      uses the planned question for the next item).
//
// Code checks run BEFORE the model (urgent and safety keep their existing
// paths; scam phrases flag `scam`) and AFTER it (agentGuard rejects an unsafe
// `say` and substitutes the safe written line). The model never decides
// alerts, never writes bank questions, never names a condition.

import { chat } from "./sarvam.js";
import { detectUrgent, detectMedical, detectScam } from "./extract.js";
import { hasSafetyPhrase } from "./signals.js";
import { guardSay } from "./agentGuard.js";
import { buildSystemPrompt, planUserPrompt, turnUserPrompt, TURN_KINDS } from "./agentPrompt.js";
import { nextUncovered } from "./agenda.js";
import { BUILTIN } from "./script.js";
import { bankEntry } from "./questionBank.js";
import { greetingLineId, partOfDay, istClock } from "./timeOfDay.js";

export const PLAN_BUDGET_MS = 2500;
export const TURN_BUDGET_MS = 2000;

export { TURN_KINDS };

const asIds = (agenda = []) => (agenda || []).map((a) => a.id).filter(Boolean);

function fill(template, vars = {}) {
  let out = template || "";
  for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(value);
  return out;
}

// The safe written line for an agenda item, in the loved one's language:
// the reviewed bank line, never model text. Falls back to English.
export function bankLine(agendaItem, profile = {}, language = "en-IN") {
  const lines = BUILTIN[language] || BUILTIN["en-IN"];
  const id = String((agendaItem && agendaItem.id) || "").split(":")[0];
  const template = lines[id] || BUILTIN["en-IN"][id] || "...";
  const meds = new Map(((profile && profile.medicines) || []).map((m) => [m.id, m]));
  const med = agendaItem && agendaItem.medicineId ? meds.get(agendaItem.medicineId) : null;
  return fill(template, {
    parent: (profile && profile.parentCallName) || "Maa",
    child: (profile && profile.childName) || "your family",
    medicine: (med && med.name) || (agendaItem && agendaItem.label) || "medicine",
    label: (agendaItem && agendaItem.label) || "",
  });
}

function fixedLine(id, profile = {}, language = "en-IN") {
  const lines = BUILTIN[language] || BUILTIN["en-IN"];
  const template = lines[id] || BUILTIN["en-IN"][id] || "...";
  return fill(template, {
    parent: (profile && profile.parentCallName) || "Maa",
    child: (profile && profile.childName) || "your family",
  });
}

// Keeps only the sentences that are not questions ("Good to hear. Are you
// resting?" -> "Good to hear."). Empty when the whole reply was a question.
// A question must sound like one: if the model ended it with "." or "।",
// end it with "?" so the voice rises instead of reading a flat statement.
export function asQuestion(text) {
  const t = String(text || "").trim();
  if (!t || /[?？]$/.test(t)) return t;
  return `${t.replace(/[.।॥]+$/u, "")}?`;
}

export function withoutQuestions(text) {
  const parts = String(text || "").match(/[^.!?।]+[.!?।]*/g) || [];
  return parts.filter((s) => !/\?\s*$/.test(s.trim())).join("").trim();
}

// Strip code fences; parse strict JSON. Returns null on any failure.
function parseJson(text) {
  const raw = String(text || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function profileOf(profile = {}) {
  return {
    callName: (profile && profile.parentCallName) || "Maa",
    childName: (profile && profile.childName) || "your family",
    language: (profile && profile.language) || "en-IN",
    situations: (profile && profile.situations) || [],
  };
}

// Topics asked in the last 7 days + notable recent facts, for the plan call.
function recentContext(history = []) {
  const last7 = (history || []).slice(-7);
  const topics = [];
  for (const c of last7) {
    for (const t of c.turns || []) {
      const q = bankEntry(String(t.questionId || "").split(":")[0]);
      const topic = q && q.topic;
      if (topic && !topics.includes(topic)) topics.push(topic);
    }
  }
  const facts = [];
  for (const c of last7.slice(-3)) {
    const r = c.record || {};
    if ((r.pain || []).length > 0) facts.push(`mentioned ${r.pain[0].bodyPart || "body"} pain on ${c.date}`);
    if (r.ateWell === false) facts.push(`ate little on ${c.date}`);
    if (r.wentOut === false) facts.push(`stayed in on ${c.date}`);
  }
  return { topics, facts };
}

// --- Call 1: the opening + one phrased question per agenda item. ---
// Returns { opening, questions } or null (use the bank lines).
export async function planOpening({ profile = {}, agenda = [], history = [], now = new Date() } = {}, { timeoutMs = PLAN_BUDGET_MS } = {}) {
  const who = profileOf(profile);
  if (!Array.isArray(agenda) || agenda.length === 0) return null;
  const { topics, facts } = recentContext(history);
  const messages = [
    { role: "system", content: buildSystemPrompt(who) },
    {
      role: "user",
      content: planUserPrompt({ agenda, topics, facts, callName: who.callName, childName: who.childName, language: who.language, timeOfDay: partOfDay(now), clock: istClock(now) }),
    },
  ];
  let data;
  try {
    data = await chat(messages, { temperature: 0.7, maxTokens: 500, timeoutMs, json: true });
  } catch {
    return null;
  }
  const parsed = parseJson(data.text);
  if (!parsed || typeof parsed.opening !== "string" || !parsed.opening.trim()) return null;
  const ids = new Set(asIds(agenda));
  const questions = {};
  const given = parsed.questions && typeof parsed.questions === "object" ? parsed.questions : {};
  for (const [id, text] of Object.entries(given)) {
    if (ids.has(id) && typeof text === "string" && text.trim()) questions[id] = text.trim();
  }
  // Every agenda item needs a question; missing ones use the safe bank line.
  for (const id of ids) {
    if (!questions[id]) {
      const item = agenda.find((a) => a.id === id);
      questions[id] = bankLine(item, profile, who.language);
    }
  }
  // Guard every line the loved one would hear.
  const fallbackOf = (id) => bankLine(agenda.find((a) => a.id === id), profile, who.language);
  // The greeting never asks a question: the first agenda question follows it.
  const opening = guardSay(withoutQuestions(parsed.opening), { lang: who.language, fallback: fixedLine(greetingLineId(now), profile, who.language) });
  const guarded = {};
  for (const id of ids) {
    const g = guardSay(questions[id], { lang: who.language, fallback: fallbackOf(id) });
    guarded[id] = asQuestion(g.say);
  }
  return { opening: opening.say, questions: guarded };
}

// Local pre-checks shared by the turn call. Returns a fixed response when the
// code decides without the model, else null (ask the model).
function localTurn({ transcript = "", englishTranscript = "", profile = {} } = {}) {
  const who = profileOf(profile);
  const texts = [transcript, englishTranscript].filter(Boolean);
  const turns = [{ transcript: transcript || englishTranscript, englishTranscript }];
  if (hasSafetyPhrase(turns, who.language)) {
    return { kind: "answer", line: "safety", say: fixedLine("safety", profile, who.language), covers: [], next: null, done: false, flags: { safety: true }, local: true };
  }
  const urgent = [...new Set(texts.flatMap((t) => detectUrgent(t)))];
  if (urgent.length > 0) {
    return { kind: "answer", line: "urgent", say: fixedLine("urgent", profile, who.language), covers: [], next: null, done: false, flags: { urgent: true, urgentWords: urgent }, local: true };
  }
  if (texts.some((t) => detectScam(t))) {
    return { kind: "scam", line: "scam", say: fixedLine("scam", profile, who.language), covers: [], next: null, done: false, flags: { scam: true }, saveNow: true, local: true };
  }
  if (texts.some((t) => detectMedical(t))) {
    return { kind: "medical_question", line: "medical", say: fixedLine("medical", profile, who.language), covers: [], next: null, done: false, flags: {}, local: true };
  }
  return null;
}

// --- Call 2: react to one answer. ---
// Returns { kind, say, covers, next, done, showCall, flags } or null on model
// failure (the client uses the planned question for the next item).
export async function turnReply(
  { profile = {}, agenda = [], agendaItem = null, transcript = "", englishTranscript = "", history = [], covered = [] } = {},
  { timeoutMs = TURN_BUDGET_MS } = {}
) {
  const who = profileOf(profile);
  const ids = asIds(agenda);
  const current = agendaItem && agendaItem.id ? agendaItem.id : null;

  const local = localTurn({ transcript, englishTranscript, agendaItem, profile, history });
  if (local) {
    const next = nextUncovered(agenda, covered, current);
    return { ...local, covers: current ? [current] : [], next, done: next === null };
  }

  const messages = [
    { role: "system", content: buildSystemPrompt(who) },
    {
      role: "user",
      content: turnUserPrompt({
        agendaItem,
        nextItem: agenda.find((a) => a.id === nextUncovered(agenda, [...(covered || []), ...(current ? [current] : [])], current)) || null,
        // What was asked, in plain English, so the reaction fits the question.
        askedText: agendaItem ? bankLine(agendaItem, profile, "en-IN") : "",
        callName: who.callName,
        transcript,
        englishTranscript,
        history,
        language: who.language,
      }),
    },
  ];
  let data;
  try {
    data = await chat(messages, { temperature: 0.7, maxTokens: 200, timeoutMs, json: true });
  } catch {
    return null;
  }
  const parsed = parseJson(data.text);
  if (!parsed || !TURN_KINDS.includes(parsed.kind) || typeof parsed.say !== "string") return null;

  const covers = Array.isArray(parsed.covers) ? parsed.covers.filter((id) => ids.includes(id)) : [];
  if (current && !covers.includes(current)) covers.push(current);
  let next = typeof parsed.next === "string" && ids.includes(parsed.next) ? parsed.next : nextUncovered(agenda, [...(covered || []), ...covers], null);
  // A safety or scam label from the model never overrides code: re-check.
  const recheck = localTurn({ transcript, englishTranscript, agendaItem, profile, history });
  if (recheck && (recheck.flags.safety || recheck.flags.urgent || recheck.flags.scam)) {
    return { ...recheck, covers, next, done: false };
  }
  const done = parsed.done === true || next === null;
  if (done) next = null;

  // Guard what the loved one would hear. A rejected reaction is simply left
  // out (the app then asks the next question itself), never replaced by a
  // question, so nothing is asked twice. At the end, the closing line.
  const fallback = done ? fixedLine("closing", profile, who.language) : "";
  // The app asks the next question itself: drop any question the model added.
  const reaction = done ? parsed.say : withoutQuestions(parsed.say);
  const guarded = guardSay(reaction, { lang: who.language, fallback });
  const showCall = parsed.kind === "request" && parsed.showCall === true;
  return {
    kind: parsed.kind,
    say: guarded.say,
    covers,
    next,
    done,
    showCall,
    flags: {},
  };
}
