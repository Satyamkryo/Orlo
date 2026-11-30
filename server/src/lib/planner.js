// The daily plan (spec 1.16, 2.21): 5 to 7 questions chosen from the reviewed
// bank. Pure: no Express, no file access, no network.
//
//   1. greeting (fixed, not in the plan)
//   2. one question per medicine, and one per reminder that was not marked done
//   3. 2-3 daily-life questions (food and going out every day; sleep and how they
//      feel take turns)
//   4. 1-2 follow-ups: yesterday's topic, a signal drifting from their own normal,
//      a condition topic from `situations`, or one light wellbeing question
//   5. "Is there anything else you want to tell me?" (fixed)
//   6. closing (fixed, not in the plan)
//
// Without a key a deterministic scorer picks the follow-ups. With a key Prism may
// pick among the same eligible ids (prismPickRequest / parsePrismPicks); it can
// only choose, never write, and an invalid pick falls back to the scorer.

import { BANK, FIXED, bankEntry, planId } from "./questionBank.js";
import { kolkataDateString } from "./patterns.js";

export const MAX_QUESTIONS = 7;
export const MAX_FOLLOWUPS = 2;

const PROB = 0.8;
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function daysBetween(fromDate, toDate) {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86400000);
}

const sortedByDate = (history) => [...(history || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

// id -> the date it was last asked (what was actually asked, else what was planned).
export function lastAsked(history) {
  const map = new Map();
  for (const c of sortedByDate(history)) {
    const ids = (c.turns && c.turns.length ? c.turns.map((t) => t.questionId) : (c.plan || []).map(planId)).filter(Boolean);
    for (const id of ids) map.set(id, c.date);
  }
  return map;
}

// What has been happening, read from the saved record and signals (never from a model here).
export function contextOf(history) {
  const h = sortedByDate(history);
  const last = h.at(-1) || null;
  const last5 = h.slice(-5);
  const count = (list, pred) => list.filter(pred).length;
  return {
    painYesterday: Boolean(last && last.record && (last.record.pain || []).length > 0),
    ateLittleYesterday: Boolean(last && last.record && last.record.ateWell === false),
    sleepDrift: count(last5, (c) => (num(c.signals && c.signals.sleepPoor) ?? 0) >= PROB) >= 3,
    stayingIn:
      count(last5, (c) => c.record && c.record.wentOut === false) >= 3 ||
      count(last5, (c) => (num(c.signals && c.signals.emotions && c.signals.emotions.lonely) ?? 0) >= PROB) >= 2,
    lowEnergy: count(h.slice(-3), (c) => {
      const e = num(c.signals && c.signals.energy);
      return e !== null && e <= 1.2;
    }) >= 2,
  };
}

const TRIGGER = {
  fu_pain_better: (ctx) => ctx.painYesterday,
  fu_eat_better: (ctx) => ctx.ateLittleYesterday,
  fu_sleep: (ctx) => ctx.sleepDrift,
  fu_call: (ctx) => ctx.stayingIn,
};

// Higher scores are asked first. A real reason (yesterday's topic, a drift) beats a
// rotation pick, and a rotation pick is the one asked longest ago.
function scoreOf(q, ctx, sits, daysSince, wellbeingDue) {
  const since = Math.min(daysSince, 10);
  // A wellbeing question is asked about every other day, so a steady run of
  // condition questions never crowds it out.
  const rota = q.kind === "wellbeing" && wellbeingDue ? 30 : 0;
  switch (q.id) {
    case "fu_pain_better": return 100;
    case "fu_sleep": return 95;
    case "fu_eat_better": return 90;
    case "fu_call": return 85;
    case "wb_energy": return ctx.lowEnergy ? 80 : 40 + since + rota;
    case "wb_lonely": return 40 + since + rota + (sits.includes("lives_alone") || sits.includes("low_mood") ? 15 : 0);
    case "wb_enjoy": return 40 + since + rota + (sits.includes("low_mood") ? 10 : 0);
    default: return (q.kind === "condition" ? 50 : 40) + since + rota;
  }
}

// Everything that may be asked today as a follow-up: the situations match, the
// cooldown has passed, and a follow-up's own trigger holds. Sorted best first.
export function eligible(profile, history, now = new Date()) {
  const today = kolkataDateString(now);
  const sits = (profile && profile.situations) || [];
  const asked = lastAsked(history);
  const ctx = contextOf(history);
  const lastWellbeing = [...asked.entries()].filter(([id]) => bankEntry(id)?.kind === "wellbeing").map(([, d]) => d).sort().at(-1);
  const wellbeingDue = !lastWellbeing || daysBetween(lastWellbeing, today) >= 2;
  const out = [];
  for (const q of BANK) {
    if (!["followup", "wellbeing", "condition"].includes(q.kind)) continue;
    if (q.situations && !q.situations.some((s) => sits.includes(s))) continue;
    const date = asked.get(q.id);
    const daysSince = date ? daysBetween(date, today) : Infinity;
    if (daysSince < q.cooldownDays) continue;
    if (TRIGGER[q.id] && !TRIGGER[q.id](ctx)) continue;
    out.push({ ...q, daysSince, score: scoreOf(q, ctx, sits, daysSince, wellbeingDue) });
  }
  // Stable: bank order breaks ties, so the same history always gives the same plan.
  return out.sort((a, b) => b.score - a.score);
}

// The no-key picker: the best `n` eligible follow-ups, at most one wellbeing question.
export function scoreFallback(entries, n) {
  const picked = [];
  let wellbeing = 0;
  for (const q of entries) {
    if (picked.length >= n) break;
    if (q.kind === "wellbeing" && wellbeing >= 1) continue;
    if (q.kind === "wellbeing") wellbeing += 1;
    picked.push(q.id);
  }
  return picked;
}

// Sleep and "how are you feeling" take turns: whichever was asked longest ago.
function rotatingCore(asked, today) {
  const since = (id) => (asked.get(id) ? daysBetween(asked.get(id), today) : Infinity);
  return since("ask_sleep") >= since("ask_feeling") ? "ask_sleep" : "ask_feeling";
}

// The Round 2 plan, used whenever the planner cannot answer in time.
export function roundTwoPlan(profile) {
  return [
    ...((profile && profile.medicines) || []).map((m) => `${FIXED.medicine}:${m.id}`),
    "ask_meal",
    "ask_outing",
    FIXED.anything,
  ];
}

// `pending`: reminders not marked done since the last check-in, [{ reminderId }].
// `picks`: follow-up ids chosen by Prism (validated here; extras and unknowns are dropped).
export function buildPlan({ profile = {}, history = [], now = new Date(), pending = [], picks = null } = {}) {
  const today = kolkataDateString(now);
  const asked = lastAsked(history);
  const fixed = [
    ...(profile.medicines || []).map((m) => `${FIXED.medicine}:${m.id}`),
    ...pending.slice(0, 2).map((p) => `ask_rem_done:${p.reminderId}`),
  ];
  // The closing question is always there, so it counts against the 7.
  const rest = Math.max(2, MAX_QUESTIONS - (fixed.length + 1));
  const core = ["ask_meal", "ask_outing"];
  if (rest >= 4) core.push(rotatingCore(asked, today));
  const followN = Math.min(MAX_FOLLOWUPS, rest - core.length);

  const pool = eligible(profile, history, now);
  const ids = new Set(pool.map((q) => q.id));
  const chosen = [];
  let wellbeing = 0;
  const take = (id) => {
    const q = bankEntry(id);
    if (!q || !ids.has(id) || chosen.includes(id) || chosen.length >= followN) return;
    if (q.kind === "wellbeing" && wellbeing >= 1) return;
    if (q.kind === "wellbeing") wellbeing += 1;
    chosen.push(id);
  };
  for (const id of Array.isArray(picks) ? picks : []) take(id);
  for (const id of scoreFallback(pool, followN + 3)) take(id);

  return [...fixed, ...core, ...chosen, FIXED.anything];
}

// ---------------------------------------------------------------- Prism picking

// A short, plain summary of the last 7 check-ins for the picking model. Numbers only.
function recentState(history) {
  return sortedByDate(history).slice(-7).map((c) => ({
    date: c.date,
    mood: num(c.signals && c.signals.mood),
    lonely: num(c.signals && c.signals.emotions && c.signals.emotions.lonely),
    sleepPoor: num(c.signals && c.signals.sleepPoor),
    energy: num(c.signals && c.signals.energy),
    pain: Boolean(c.record && (c.record.pain || []).length),
    ateWell: c.record ? c.record.ateWell ?? null : null,
    wentOut: c.record ? c.record.wentOut ?? null : null,
  }));
}

// One `choice` question per follow-up slot over the eligible ids (2 to 255 options).
// Returns null when there is nothing to choose between.
export function prismPickRequest({ profile = {}, history = [], now = new Date(), slots = MAX_FOLLOWUPS } = {}) {
  const pool = eligible(profile, history, now);
  if (pool.length < 2) return null;
  const criteria = Object.fromEntries(pool.slice(0, 255).map((q) => [q.id, q.when || `Ask about ${q.topic}`]));
  const questions = {};
  for (let i = 1; i <= slots; i++) {
    questions[`slot${i}`] = {
      type: "choice",
      instructions: "Which gentle, everyday follow-up question would help the family most today? Choose the one that best fits what has been happening.",
      criteria,
    };
  }
  // situationNote: the family's own words for "Something else"; Prism may only choose bank ids.
  return { state: { situations: profile.situations || [], situationNote: profile.situationOther || null, recent: recentState(history) }, questions };
}

// Prism's choices in slot order, only ids that were really offered. Bad shapes give [].
export function parsePrismPicks(answers, eligibleIds, slots = MAX_FOLLOWUPS) {
  const out = [];
  for (let i = 1; i <= slots; i++) {
    const a = answers && answers[`slot${i}`];
    if (a && a.type === "choice" && typeof a.choice === "string" && eligibleIds.includes(a.choice) && !out.includes(a.choice)) {
      out.push(a.choice);
    }
  }
  return out;
}
