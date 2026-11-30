// Round 3 theme alerts (spec 1.15 Baselines and alerting, 1.18). Pure functions.
//
// The model labels; code decides. Prism (or the word lists) only supplies
// numbers and probabilities on each check-in. Whether anything reaches the family
// is decided here, against the person's own baseline, and every alert carries
// its evidence ("lonely on 4 of the last 5 check-ins"). A probability counts only at
// >= 0.80 (>= 0.60 for safetyConcern, where a missed call costs more than a false alarm).
// One bad day never alerts: a signal must be off on 3 of the last 5 check-ins,
// or trend the same way for 7. Alerts never name a disease: they say what changed
// and suggest a gentle check.

import { baselineOf, isOff, median, trendsWorse } from "./baseline.js";
import { repeatedStoryDays } from "./speechFeatures.js";

export const PROB_THRESHOLD = 0.8;
export const SAFETY_THRESHOLD = 0.6;
export const HELPLINE = { name: "Tele-MANAS", number: "14416", note: "free, 24×7" };

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const countOf = (list, pred) => list.filter((c) => pred(c) === true).length;
const prob = (c, key) => num(c && c.signals && c.signals[key]);
const emotion = (c, key) => num(c && c.signals && c.signals.emotions && c.signals.emotions[key]);

// Baseline for a numeric value, learned from the check-ins before the recent window.
function baselineBefore(sorted, recentN, get, opts) {
  return baselineOf(sorted.slice(0, -recentN).map(get), opts);
}

// "a", "a and b", "a, b and c"
function joinList(items) {
  return items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function alert(id, type, severity, title, detail, count, window) {
  return { id, type, severity, title, detail, evidence: { count, window } };
}

function safetyAlert(today, parent) {
  if (!today) return null;
  const p = prob(today, "safetyConcern");
  if (p === null || p < SAFETY_THRESHOLD) return null;
  return {
    id: "safety",
    type: "safety",
    severity: "urgent",
    title: `${parent} said something worrying`,
    detail: `${parent} said something worrying. Please call them now. ${HELPLINE.name} helpline: ${HELPLINE.number} (${HELPLINE.note}).`,
    helpline: { ...HELPLINE },
    evidence: { count: 1, window: 1 },
  };
}

function moodAlert(sorted, parent) {
  const last5 = sorted.slice(-5);
  const base = baselineBefore(sorted, 5, (c) => num(c.signals && c.signals.mood), { minSpread: 0.5 });
  const off = countOf(last5, (c) => {
    const v = num(c.signals && c.signals.mood);
    return v !== null && isOff(v, base, { direction: "low", floor: 1 });
  });
  if (off >= 3) {
    return alert("mood", "mood", "warning", "Sounding low", `${parent} sounded low on ${off} of the last 5 check-ins.`, off, 5);
  }
  const last7 = sorted.slice(-7).map((c) => num(c.signals && c.signals.mood));
  if (trendsWorse(last7, { direction: "low", change: 1, need: 6 })) {
    return alert("mood", "mood", "warning", "Sounding lower", `${parent}'s mood has drifted lower over the last 7 check-ins.`, 7, 7);
  }
  return null;
}

function lonelinessAlert(sorted, parent) {
  const last5 = sorted.slice(-5);
  const n = countOf(last5, (c) => (emotion(c, "lonely") ?? 0) >= PROB_THRESHOLD);
  if (n < 3) return null;
  return alert("loneliness", "loneliness", "warning", "Feeling lonely", `${parent} talked about feeling lonely on ${n} of the last 5 days.`, n, 5);
}

function playingDownAlert(sorted, parent) {
  const last7 = sorted.slice(-7);
  const n = countOf(last7, (c) => (prob(c, "playingDown") ?? 0) >= PROB_THRESHOLD);
  if (n < 3) return null;
  return alert(
    "playing_down",
    "playing_down",
    "info",
    "Playing it down",
    `${parent} said "I'm fine" while mentioning a problem on ${n} of the last 7 days.`,
    n,
    7
  );
}

function sleepEnergyAlert(sorted, parent) {
  const last5 = sorted.slice(-5);
  const poor = countOf(last5, (c) => (prob(c, "sleepPoor") ?? 0) >= PROB_THRESHOLD);
  if (poor >= 3) {
    return alert("sleep_energy", "sleep_energy", "warning", "Sleeping badly", `${parent} slept badly on ${poor} of the last 5 nights.`, poor, 5);
  }
  const tired = countOf(last5, (c) => {
    const e = num(c.signals && c.signals.energy);
    return e !== null && e <= 1.2;
  });
  if (tired >= 3) {
    return alert("sleep_energy", "sleep_energy", "warning", "Low energy", `${parent} seemed tired on ${tired} of the last 5 check-ins.`, tired, 5);
  }
  return null;
}

function memoryAlert(sorted, parent) {
  const last7 = sorted.slice(-7);
  const repeatedInDay = countOf(last7, (c) => (num(c.features && c.features.repetition) ?? 0) >= 1);
  const acrossDays = repeatedStoryDays(last7);
  const lostTrack = countOf(last7, (c) => (prob(c, "offTopic") ?? 0) >= PROB_THRESHOLD || (prob(c, "timeConfusion") ?? 0) >= PROB_THRESHOLD);
  const stories = Math.max(repeatedInDay, acrossDays);
  if (stories >= 3) {
    return alert("memory_attention", "memory_attention", "info", "Repeating stories", `${parent} repeated the same story on ${stories} of the last 7 days. Worth a gentle check.`, stories, 7);
  }
  if (lostTrack >= 3) {
    return alert("memory_attention", "memory_attention", "info", "Losing track", `${parent} seemed to lose track of the question on ${lostTrack} of the last 7 days. Worth a gentle check.`, lostTrack, 7);
  }
  return null;
}

// Speaking less: fewer words than their own normal, and the way they say it.
// The older reply-length rule (spec 1.9) still counts, for check-ins without features.
function speakingLessAlert(sorted, parent) {
  const last5 = sorted.slice(-5);
  const get = (key) => (c) => num(c.features && c.features[key]);
  const wordsBase = baselineBefore(sorted, 5, get("wordsPerAnswer"), { minSpread: { rel: 0.15, abs: 0.5 } });
  const wordsOff = countOf(last5, (c) => isOff(get("wordsPerAnswer")(c), wordsBase, { direction: "low" }));
  if (wordsOff >= 3 && wordsBase) {
    const recent = median(last5.map(get("wordsPerAnswer")));
    const ratio = recent !== null && wordsBase.median > 0 ? recent / wordsBase.median : null;
    const clauses = [ratio !== null && ratio <= 0.6 ? "About half as many words as usual" : "Fewer words than usual"];
    const extras = [];
    const offHigh = (key, opts) => {
      const b = baselineBefore(sorted, 5, get(key), opts);
      return b && countOf(last5, (c) => isOff(get(key)(c), b, { direction: "high" })) >= 3;
    };
    if (offHigh("pausesPerAnswer", { minSpread: 0.5 })) extras.push("longer pauses");
    if (offHigh("responseLatency", { minSpread: 0.5 })) extras.push("slower to start answering");
    const rate = baselineBefore(sorted, 5, get("speechRate"), { minSpread: { rel: 0.15 } });
    if (rate && countOf(last5, (c) => isOff(get("speechRate")(c), rate, { direction: "low" })) >= 3) extras.push("slower speech");
    const detail = `${clauses[0]} this week${extras.length ? `, and ${joinList(extras)}` : ""}.`;
    return alert("speaking_less", "speaking_less", "warning", "Speaking less", detail, wordsOff, 5);
  }
  if (sorted.length >= 17) {
    const avg = (arr) => {
      const vals = arr.map((c) => num(c.record && c.record.replySecondsAvg)).filter((v) => v !== null);
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    };
    const recentAvg = avg(sorted.slice(-3));
    const prevAvg = avg(sorted.slice(-17, -3));
    if (recentAvg !== null && prevAvg !== null && prevAvg > 0 && recentAvg < prevAvg * 0.5) {
      return alert("speaking_less", "speaking_less", "warning", "Speaking less", "Replies are much shorter than usual this week.", 3, 17);
    }
  }
  return null;
}

// Reminders theme: a reminder missed on 3 of the last 7 days, or often done late.
// Medicines are left out: "medicine missed 2 days in a row" already comes from the
// check-in answers, and counting both would alert twice.
export function reminderAlerts(stats, parent) {
  const out = [];
  const worst = [...stats].filter((s) => s.type !== "medicine").sort((a, b) => b.missedDays - a.missedDays || b.lateDays - a.lateDays);
  for (const s of worst) {
    if (out.length >= 2) break;
    if (s.missedDays >= 3) {
      out.push(alert(`reminders:${s.reminderId}`, "reminders", "warning", `${s.label} skipped`, `${s.label} skipped on ${s.missedDays} of the last ${s.window} days.`, s.missedDays, s.window));
    } else if (s.lateDays >= 4) {
      out.push(alert(`reminders:${s.reminderId}`, "reminders", "info", `${s.label} often late`, `${parent} did ${s.label} late on ${s.lateDays} of the last ${s.window} days.`, s.lateDays, s.window));
    }
  }
  return out;
}

// All Round 3 alerts for a person with enough history, in no particular order.
export function themeAlerts({ sorted, parent, today, reminderStats = [] }) {
  return [
    safetyAlert(today, parent),
    moodAlert(sorted, parent),
    lonelinessAlert(sorted, parent),
    speakingLessAlert(sorted, parent),
    sleepEnergyAlert(sorted, parent),
    playingDownAlert(sorted, parent),
    memoryAlert(sorted, parent),
    ...reminderAlerts(reminderStats, parent),
  ].filter(Boolean);
}

// Only the safety alert: it can fire with any amount of history.
export function safetyOnly({ parent, today }) {
  return safetyAlert(today, parent);
}
