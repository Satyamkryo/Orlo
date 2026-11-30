// Pattern alerts from the last 30 days (spec 1.9 + 2.7).
// Pure functions: no React, Express or file access.
// Unknown (null) never counts as false.
//
// Round 2 rules live here; the Round 3 theme rules (mood, loneliness, speaking less,
// sleep, memory, playing it down, safety) live in themes.js. Both decide against
// the person's own baseline and attach evidence. Until a person has MIN_HISTORY
// check-ins only urgent and safety alerts can fire ("still learning" what is normal).

export function kolkataDateString(d) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function kolkataMinutes(d) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  return get("hour") * 60 + get("minute");
}

function parseHhMm(s) {
  const m = /^(\d{2}):(\d{2})$/.exec(s || "");
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

import { englishBodyPart } from "./summary.js";
import { themeAlerts, safetyOnly, reminderAlerts } from "./themes.js";
import { reminderStats } from "./reminders.js";

export const MIN_HISTORY = 7;

function sortedByDate(checkins) {
  return [...(checkins || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function medsTakenFor(record) {
  const meds = (record && record.medicines) || [];
  if (meds.length === 0) return null;
  const known = meds.map((m) => m.taken).filter((t) => t === "yes" || t === "no" || t === "unclear");
  if (known.length === 0) return null;
  const hasYes = known.includes("yes");
  const hasNo = known.includes("no");
  const hasUnclear = known.includes("unclear");
  if (hasNo && hasYes) return "some";
  if (hasNo) return "none";
  if (hasUnclear) return "unclear";
  return "all";
}

function mostCommonBodyPart(checkins) {
  const counts = {};
  for (const c of checkins) {
    for (const p of (c.record && c.record.pain) || []) {
      const b = (p.bodyPart || "pain").toLowerCase();
      counts[b] = (counts[b] || 0) + 1;
    }
  }
  let best = null;
  let bestN = 0;
  for (const [b, n] of Object.entries(counts)) {
    if (n > bestN) {
      best = b;
      bestN = n;
    }
  }
  return best;
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const SEVERITY_RANK = { urgent: 0, warning: 1, info: 2 };
const TYPE_ORDER = [
  "urgent",
  "safety",
  "scam",
  "missed_checkin",
  "medicine_missed",
  "mood",
  "loneliness",
  "speaking_less",
  "pain_repeating",
  "not_going_out",
  "eating_less",
  "sleep_energy",
  "reminders",
  "memory_attention",
  "playing_down",
];

const ALWAYS_ALERT = new Set(["urgent", "safety", "scam"]);

// A check-in that mentions a call asking for an OTP or bank details (spec 2.24).
// Prompt 1 sets record.flags.scam; the transcript fallback keeps the dashboard
// alert working on words alone. Fires from day 1 like urgent and safety.
function hasScamSignal(checkin) {
  const record = (checkin && checkin.record) || {};
  if (record.flags && record.flags.scam === true) return true;
  if (record.scam === true) return true;
  const HITS = ["otp", "one time password", "one-time password", "cvv", "upi pin", "bank details", "bank account", "account number", "kyc", "lottery", "prize money", "ओटीपी", "बैंक"];
  for (const t of (checkin && checkin.turns) || []) {
    const hay = `${t.transcript || ""} ${t.englishTranscript || ""}`.toLowerCase();
    if (HITS.some((h) => hay.includes(h))) return true;
  }
  return false;
}

export function buildAlerts({ profile = {}, checkins = [], now = new Date(), minHistory = MIN_HISTORY, reminderLog = [] } = {}) {
  const sorted = sortedByDate(checkins);
  const alerts = [];
  const parent = profile.parentCallName || "Maa";
  const child = profile.childName || "family";

  const todayStr = kolkataDateString(now);
  const todayCheckin = sorted.filter((c) => c.date === todayStr).at(-1) || null;

  // Urgent: today's check-in has urgent words
  if (
    todayCheckin &&
    (todayCheckin.record?.urgent || (todayCheckin.record?.urgentWords || []).length > 0)
  ) {
    const words = (todayCheckin.record.urgentWords || []).join(", ");
    alerts.push({
      id: "urgent",
      type: "urgent",
      severity: "urgent",
      title: `Urgent — ${parent} may need help now`,
      detail: words
        ? `${parent} said "${words}". Call ${child} now.`
        : `${parent} may need help. Call ${child} now.`,
      evidence: { count: 1, window: 1 },
    });
  }

  // Scam: today's check-in mentions a call asking for an OTP or bank details
  if (todayCheckin && hasScamSignal(todayCheckin)) {
    alerts.push({
      id: "scam",
      type: "scam",
      severity: "urgent",
      title: "Possible scam call",
      detail: `${parent} mentioned a call asking for an OTP or bank details.`,
      evidence: { count: 1, window: 1 },
    });
  }

  // Missed check-in: none today and now > checkinTime + 2h
  {
    const checkinMin = parseHhMm(profile.checkinTime || "08:00") ?? 8 * 60;
    if (!todayCheckin && kolkataMinutes(now) > checkinMin + 120) {
      alerts.push({
        id: "missed_checkin",
        type: "missed_checkin",
        severity: "warning",
        title: "No check-in yet today",
        detail: "No check-in yet today.",
        evidence: { count: 0, window: 1 },
      });
    }
  }

  // Medicine missed: same medicine taken = no on the 2 latest check-in days
  {
    const latest2 = sorted.slice(-2);
    if (latest2.length === 2) {
      const ids = new Set();
      for (const c of latest2) {
        for (const m of (c.record?.medicines || [])) ids.add(m.id);
      }
      for (const id of ids) {
        const states = latest2.map((c) =>
          (c.record?.medicines || []).find((m) => m.id === id)
        );
        if (states.every((m) => m && m.taken === "no")) {
          const name = states[0].name || "medicine";
          alerts.push({
            id: `medicine_missed:${id}`,
            type: "medicine_missed",
            severity: "warning",
            title: `${cap(name)} missed 2 days in a row`,
            detail: `${cap(name)} missed 2 days in a row.`,
            evidence: { count: 2, window: 2 },
          });
        }
      }
    }
  }

  const last7 = sorted.slice(-7);

  // Pain repeating: pain on 3+ of last 7
  if (last7.length === 7) {
    const withPain = last7.filter((c) => (c.record?.pain || []).length > 0);
    if (withPain.length >= 3) {
      const part = englishBodyPart(mostCommonBodyPart(withPain));
      const label = part ? `${cap(part)} pain` : "Pain";
      alerts.push({
        id: "pain_repeating",
        type: "pain_repeating",
        severity: "warning",
        title: "Pain coming up often",
        detail: `${label} mentioned on ${withPain.length} of the last 7 days.`,
        evidence: { count: withPain.length, window: 7 },
      });
    }
  }

  // Not going out: wentOut === false on each of last 7
  if (last7.length === 7 && last7.every((c) => c.record?.wentOut === false)) {
    alerts.push({
      id: "not_going_out",
      type: "not_going_out",
      severity: "warning",
      title: "Staying home",
      detail: "Hasn't gone out or met anyone in 7 days.",
      evidence: { count: 7, window: 7 },
    });
  }

  // Eating less: ateWell === false on 3+ of last 7
  if (last7.length === 7) {
    const poor = last7.filter((c) => c.record?.ateWell === false);
    if (poor.length >= 3) {
      alerts.push({
        id: "eating_less",
        type: "eating_less",
        severity: "warning",
        title: "Eating less",
        detail: `Said ${parent === "Maa" ? "she" : "they"} wasn't hungry on ${poor.length} of the last 7 days.`,
        evidence: { count: poor.length, window: 7 },
      });
    }
  }

  // Round 3 theme rules (and the older reply-length rule, now part of "Speaking less").
  // Reminders theme: only the profile's own reminders, from the day each was first saved.
  // These are not patterns in the answers, so they fire from day 1.
  const stats = Array.isArray(profile.reminders) ? reminderStats(profile.reminders, reminderLog, now) : [];
  const learning = sorted.length < minHistory;
  if (learning) {
    const safety = safetyOnly({ parent, today: todayCheckin });
    return [
      ...alerts.filter((x) => ALWAYS_ALERT.has(x.type)),
      ...(safety ? [safety] : []),
      ...reminderAlerts(stats, parent),
    ];
  }
  alerts.push(...themeAlerts({ sorted, parent, today: todayCheckin, reminderStats: stats }));

  alerts.sort((a, b) => {
    const s = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (s !== 0) return s;
    return TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
  });
  return alerts;
}

export function buildSeries(checkins = []) {
  return sortedByDate(checkins)
    .slice(-30)
    .map((c) => ({
      date: c.date,
      medsTaken: medsTakenFor(c.record),
      ateWell: c.record?.ateWell ?? null,
      wentOut: c.record?.wentOut ?? null,
      pain: (c.record?.pain || []).length > 0,
      replySecondsAvg:
        typeof c.record?.replySecondsAvg === "number" ? c.record.replySecondsAvg : null,
      // 0-4 mood score for the 30-day mood line (null when not measured).
      mood: typeof c.signals?.mood === "number" ? c.signals.mood : null,
    }));
}

export function buildSummaryView({ profile = {}, checkins = [], now = new Date(), reminderLog = [] } = {}) {
  const sorted = sortedByDate(checkins);
  const todayStr = kolkataDateString(now);
  const todayCheckin = sorted.filter((c) => c.date === todayStr).at(-1) || null;
  return {
    today: {
      checkin: todayCheckin,
      summary: todayCheckin ? todayCheckin.summary || null : null,
    },
    alerts: buildAlerts({ profile, checkins: sorted, now, reminderLog }),
    series: buildSeries(sorted),
    // Set until there are enough check-ins to know what is normal for this person.
    learning: sorted.length < MIN_HISTORY ? { have: sorted.length, needed: MIN_HISTORY } : null,
  };
}
