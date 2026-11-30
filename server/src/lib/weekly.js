// Weekly note for the family (spec 1.18, 2.25). Pure input builder + validator.
//
// Once a week sarvam-105b (reasoning low) writes 3-4 plain sentences from that
// week's signals, alerts, reminder stats and asked questions only. Raw
// transcripts are never included; the only quoted words allowed are quotes
// already shown on the family's Day detail (signals.quote). No key or any
// failure: a rule-based note from the same numbers. Nothing here names a
// disease and nothing diagnoses; both paths are validated the same way.

import { reminderStats } from "./reminders.js";
import { buildAlerts } from "./patterns.js";
import { copyProblems } from "./safeCopy.js";

// ISO week key from an instant, in Asia/Kolkata ("2026-W48").
export function isoWeekKey(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  const istNoon = new Date(`${get("year")}-${get("month")}-${get("day")}T12:00:00+05:30`);
  const day = (istNoon.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(istNoon.getTime() + (3 - day) * 86400000);
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4, 12));
  const week = 1 + Math.round((thursday.getTime() - jan4.getTime()) / (7 * 86400000));
  return `${year}-W${String(week).padStart(2, "0")}`;
}

// The 7 full days before `now` (Asia/Kolkata), oldest first. The note is
// written once per ISO week, the first time the family opens it that week, so
// it covers the last 7 days that are over, never a half-started week.
export function lastSevenDays(now = new Date()) {
  const fmt = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  const today = new Date(`${fmt(now)}T12:00:00+05:30`);
  return Array.from({ length: 7 }, (_, i) => fmt(new Date(today.getTime() - (7 - i) * 86400000)));
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const avg = (list) => {
  const vals = list.filter((v) => v !== null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
};

// Everything the note may use. No turns, no transcripts, no audio.
export function buildWeeklyInput({ profile = {}, checkins = [], reminderLog = [], now = new Date() } = {}) {
  const week = isoWeekKey(now);
  const days = lastSevenDays(now);
  const inWeek = (checkins || []).filter((c) => days.includes(c.date));
  const name = profile.parentCallName || "Maa";

  const moods = inWeek.map((c) => num(c.signals && c.signals.mood));
  const lonelyDays = inWeek.filter((c) => num(c.signals?.emotions?.lonely) >= 0.8).length;
  const lowDays = inWeek.filter((c) => {
    const m = num(c.signals && c.signals.mood);
    return m !== null && m <= 1;
  }).length;
  const poorSleepDays = inWeek.filter((c) => num(c.signals && c.signals.sleepPoor) >= 0.8).length;
  const words = inWeek.map((c) => num(c.features && c.features.wordsPerAnswer));

  const alerts = buildAlerts({ profile, checkins, now, reminderLog });

  const reminderLines = reminderStats(profile.reminders || [], reminderLog, now, 7)
    .filter((s) => s.scheduledDays > 0)
    .map((s) =>
      s.missedDays >= 3
        ? `${s.label} skipped on ${s.missedDays} of the last ${s.window} days.`
        : s.lateDays >= 4
          ? `${name} did ${s.label} late on ${s.lateDays} of the last ${s.window} days.`
          : `${s.label} was done on time.`
    );

  const asked = [];
  for (const c of inWeek) {
    for (const p of c.plan || []) if (!asked.includes(p)) asked.push(p);
    for (const t of c.turns || []) {
      const q = t.questionId || (t.reminderId ? "ask_rem_done" : null);
      if (q && !asked.includes(q)) asked.push(q);
    }
  }

  const quotes = [];
  for (const c of inWeek) {
    const q = c.signals && c.signals.quote;
    if (q && q.text && !quotes.includes(q.text)) quotes.push(q.text);
    if (quotes.length >= 2) break;
  }

  return {
    week,
    name,
    checkinDays: new Set(inWeek.map((c) => c.date)).size,
    avgMood: avg(moods) !== null ? Math.round(avg(moods) * 10) / 10 : null,
    lowDays,
    lonelyDays,
    poorSleepDays,
    avgWords: avg(words) !== null ? Math.round(avg(words) * 10) / 10 : null,
    alertLines: alerts.map((a) => a.detail),
    reminderLines: reminderLines.slice(0, 4),
    askedQuestions: asked.slice(0, 20),
    quotes,
  };
}

// Rule-based note from the same numbers. Always 3-4 plain sentences.
export function fallbackNote(input) {
  const name = (input && input.name) || "Maa";
  const s = [];
  const days = input && typeof input.checkinDays === "number" ? input.checkinDays : 0;
  s.push(days === 0 ? `Orlo did not get through to ${name} this week.` : `Orlo talked with ${name} on ${days} day${days === 1 ? "" : "s"} this week.`);
  const mood = [];
  if ((input.lowDays || 0) >= 2) mood.push(`${name} sounded low on ${input.lowDays} days`);
  else if (input.avgMood !== null && input.avgMood !== undefined) mood.push("the mood was steady");
  if ((input.lonelyDays || 0) >= 2) mood.push(`loneliness came up on ${input.lonelyDays} days`);
  if ((input.poorSleepDays || 0) >= 2) mood.push(`sleep was poor on ${input.poorSleepDays} nights`);
  if (mood.length === 0) {
    s.push("Nothing in particular stood out in how they sounded.");
  } else {
    const joined = mood.length < 3 ? mood.join(" and ") : `${mood.slice(0, -1).join(", ")} and ${mood.at(-1)}`;
    s.push(`${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`);
  }
  const missed = (input.reminderLines || []).filter((l) => /skipped/.test(l));
  s.push(missed.length ? missed.slice(0, 2).join(" ") : "Reminders were mostly done on time.");
  const alerts = (input.alertLines || []).length;
  s.push(alerts > 0 ? "Worth a gentle conversation when you call." : "A steady week overall.");
  return s.join(" ");
}

function sentencesOf(text) {
  return String(text || [])
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const MARKDOWN_RE = /[*_#`>\[\]{}|~]|^[-+]\s/m;

// A finished note is usable when it is 2-5 plain sentences with no banned
// content. Any quote in it must already have been shown to the family.
export function validateNote(text, input = {}) {
  if (typeof text !== "string") return null;
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || t.length > 900 || MARKDOWN_RE.test(t)) return null;
  const sentences = sentencesOf(t);
  if (sentences.length < 2 || sentences.length > 5) return null;
  if (sentences.some((s) => s.length < 5 || s.length > 260)) return null;
  // Weekly sentences run longer than spoken questions; cap words, not brevity.
  if (sentences.some((s) => copyProblems(s, "en-IN", { maxWords: 26 }).length > 0)) return null;
  const shown = [...((input && input.quotes) || []), ...((input && input.alertLines) || []), ...((input && input.reminderLines) || [])].map((q) =>
    String(q).toLowerCase()
  );
  const quoted = [...t.matchAll(/"([^"]{3,140})"/g)].map((m) => m[1].toLowerCase());
  for (const q of quoted) {
    // Quotes beyond what the family already saw are rejected as invented.
    if (!shown.some((s) => s.includes(q))) return null;
  }
  return t;
}

export function weeklyPrompt(input) {
  const lines = [
    `This week: ${input.checkinDays} check-in day(s).`,
    input.avgMood !== null && input.avgMood !== undefined ? `Average mood score ${input.avgMood} of 4.` : "Mood was not measured.",
    input.lowDays ? `Low mood on ${input.lowDays} day(s).` : null,
    input.lonelyDays ? `Loneliness on ${input.lonelyDays} day(s).` : null,
    input.poorSleepDays ? `Poor sleep on ${input.poorSleepDays} night(s).` : null,
    input.avgWords !== null && input.avgWords !== undefined ? `About ${input.avgWords} words per answer on average.` : null,
    `Alerts now: ${(input.alertLines || []).join(" ") || "none"}`,
    `Reminders: ${(input.reminderLines || []).join(" ") || "none"}`,
    `Asked about: ${(input.askedQuestions || []).join(", ") || "the usual questions"}`,
    ...(input.quotes || []).map((q) => `Already shown quote: "${q}"`),
  ].filter(Boolean);
  return [
    {
      role: "system",
      content:
        "You write a short weekly note for the family of an elderly loved one in India. " +
        "Plain English, 3 to 4 short sentences, warm and concrete. Never diagnose, never name a disease, " +
        "never mention doses, never use markdown or quotes beyond the ones given. Reply with the note only.",
    },
    { role: "user", content: `Write the weekly note for ${input.name} from these facts only:\n${lines.join("\n")}` },
  ];
}
