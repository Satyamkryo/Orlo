// Numbers behind the family dashboard charts and the day-detail "How {parent}
// sounded" card. Pure: no React, no I/O. Everything is computed from the
// check-ins already loaded; dates are the server's Asia/Kolkata dates.

const OPEN_QUESTIONS = ["ask_meal", "ask_outing", "ask_anything"];

export function wordCount(text) {
  return String(text || "").trim().split(/\s+/).filter(Boolean).length;
}

export function median(values) {
  const list = values.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (list.length === 0) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

// Average words in the spoken or typed open answers of one check-in, or null.
export function wordsPerAnswer(checkin) {
  // The server measures this over every open answer in the plan (features.wordsPerAnswer).
  const measured = checkin && checkin.features && checkin.features.wordsPerAnswer;
  if (typeof measured === "number" && Number.isFinite(measured)) return measured;
  const counts = ((checkin && checkin.turns) || [])
    .filter((t) => OPEN_QUESTIONS.includes(t.questionId) && t.inputMethod !== "button" && (t.transcript || "").trim())
    .map((t) => wordCount(t.transcript));
  if (counts.length === 0) return null;
  return counts.reduce((a, b) => a + b, 0) / counts.length;
}

// The usual words per answer: the median over the check-ins given.
export function usualWords(checkins) {
  return median(checkins.map(wordsPerAnswer).filter((v) => v !== null));
}

export const MOOD_WORDS = ["Very low", "Low", "Okay", "Good", "Very good"];

// Mood as a score 0-4 and a word. Uses the analysis score when the check-in
// has one; otherwise the word-list mood ("low" or "ok"). Null when unknown.
export function moodOf(checkin) {
  const score = checkin && checkin.signals && checkin.signals.mood;
  if (typeof score === "number" && Number.isFinite(score)) {
    const rounded = Math.max(0, Math.min(4, Math.round(score)));
    return { score: rounded, word: MOOD_WORDS[rounded] };
  }
  const word = checkin && checkin.record && checkin.record.mood;
  if (word === "low") return { score: 1, word: MOOD_WORDS[1] };
  if (word === "ok") return { score: 3, word: MOOD_WORDS[3] };
  return null;
}

// The 1-2 strongest feelings in a check-in, as words, from probabilities at or above 0.80
// (the same line the alerts use). [] when nothing is clear.
const EMOTION_WORDS = { lonely: "lonely", sad: "sad", worried: "worried", irritable: "irritable", scared: "scared", hopeless: "hopeless", content: "content", grateful: "grateful", bored: "bored" };
export function topEmotions(checkin, max = 2) {
  const emotions = (checkin && checkin.signals && checkin.signals.emotions) || {};
  return Object.entries(emotions)
    .filter(([key, p]) => EMOTION_WORDS[key] && typeof p === "number" && p >= 0.8)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([key]) => EMOTION_WORDS[key]);
}

// "lonely and worried"
export function joinWords(list) {
  return list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

// Latest check-in per date.
export function byDate(checkins) {
  const map = new Map();
  for (const c of [...checkins].sort((a, b) => (a.completedAt || "").localeCompare(b.completedAt || ""))) {
    map.set(c.date, c);
  }
  return map;
}

// Pain days per 7-day bucket, oldest bucket first; the last bucket ends on the
// last date given. `dates` are consecutive days, oldest first.
export function weeklyPain(dates, days) {
  const buckets = [];
  for (let end = dates.length; end > 0; end -= 7) {
    const slice = dates.slice(Math.max(0, end - 7), end);
    const count = slice.filter((d) => days.get(d) && (days.get(d).record?.pain || []).length > 0).length;
    buckets.unshift({ from: slice[0], to: slice[slice.length - 1], count, size: slice.length });
  }
  return buckets;
}

// "Still learning" until the person has this many check-ins (spec 1.15).
export const LEARNING_CHECKINS = 7;

// Today's check-in status for the pill: "done", "partial" (stopped early on an
// urgent answer) or "none".
export function todayStatus(checkin) {
  if (!checkin) return "none";
  return checkin.partial ? "partial" : "done";
}

// "8:04 AM" from an ISO time, in India time.
export function clockTime(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })
      .format(new Date(iso))
      .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
  } catch {
    return "";
  }
}

// Minutes since midnight in Asia/Kolkata for a Date.
export function kolkataMinutesOf(date) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
    return get("hour") * 60 + get("minute");
  } catch {
    return null;
  }
}

function checkinMinutes(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || "08:00"));
  if (!m) return 8 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

// True once the daily check-in time has passed (Asia/Kolkata).
export function checkinTimePassed(checkinTime, now = new Date()) {
  const nowMin = kolkataMinutesOf(now);
  if (nowMin === null) return false;
  return nowMin >= checkinMinutes(checkinTime);
}

// A phrase comparing words to usual: "about the same as usual", "fewer words than usual".
export function wordsVsUsual(words, usual) {
  if (words === null || usual === null || usual === 0) return null;
  const ratio = words / usual;
  if (ratio < 0.65) return "fewer words than usual";
  if (ratio > 1.4) return "more words than usual";
  return "about the usual number of words";
}
