// Reminders (spec 1.17, 2.22). Pure: no Express, no file access, "now" is a parameter.
//
// A reminder has times and days (or one date). Each occurrence is one
// (reminder, date, time). The log keeps only what happened: done (on time or
// late), and how often it was snoozed. "Missed" is worked out from the clock:
// not done within 2 hours of its time. Everything is Asia/Kolkata.

export const SNOOZE_MINUTES = 15;
export const MAX_SNOOZES = 3;
export const ON_TIME_MINUTES = 30;
export const MISSED_AFTER_MINUTES = 120;
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

const HHMM = /^\d{2}:\d{2}$/;

export function istDate(d) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function istMinutes(d) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  return get("hour") * 60 + get("minute");
}

// 0 = Sunday, the day of the week of an IST date string.
export function weekdayOf(date) {
  return new Date(`${date}T12:00:00+05:30`).getUTCDay();
}

export function addDays(date, n) {
  return istDate(new Date(new Date(`${date}T12:00:00+05:30`).getTime() + n * 86400000));
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// The instant an occurrence is scheduled, as epoch ms.
export function scheduledAt(date, time) {
  return new Date(`${date}T${time}:00+05:30`).getTime();
}

// The reminder list: the profile's own `reminders`, or one per medicine
// (same ids and shape as the client, web/src/lib/reminders.js). Medicine
// reminders from old data are tracked from `since`, not retroactively.
export function remindersOf(profile, since = null) {
  if (profile && Array.isArray(profile.reminders)) return profile.reminders;
  return ((profile && profile.medicines) || []).map((m) => ({
    id: `med_${m.id}`,
    type: "medicine",
    label: m.name,
    times: [m.time],
    days: ALL_DAYS,
    ...(m.dose ? { note: m.dose } : {}),
    medicineId: m.id,
    ...(since ? { since } : {}),
  }));
}

export const keyOf = (reminderId, date, time) => `${reminderId}@${date}@${time}`;

// Is the reminder scheduled on this date (and tracked yet)?
export function activeOn(reminder, date) {
  if (reminder.since && date < reminder.since) return false;
  if (reminder.date) return reminder.date === date;
  const days = Array.isArray(reminder.days) && reminder.days.length ? reminder.days : ALL_DAYS;
  return days.includes(weekdayOf(date));
}

export function occurrencesOn(reminders, date) {
  const out = [];
  for (const r of reminders || []) {
    if (!activeOn(r, date)) continue;
    for (const time of (r.times || []).filter((t) => HHMM.test(t))) {
      out.push({ reminderId: r.id, date, time, label: r.label, type: r.type, ...(r.note ? { note: r.note } : {}), ...(r.medicineId ? { medicineId: r.medicineId } : {}) });
    }
  }
  return out.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
}

function entryFor(log, occ) {
  return (log || []).find((e) => e.reminderId === occ.reminderId && e.date === occ.date && e.time === occ.time) || null;
}

// "done_on_time" | "done_late" | "missed" | "pending" | "upcoming"
export function statusOf(occ, entry, now) {
  if (entry && (entry.status === "done_on_time" || entry.status === "done_late")) return entry.status;
  const at = scheduledAt(occ.date, occ.time);
  const t = now.getTime();
  if (t < at) return "upcoming";
  return t - at > MISSED_AFTER_MINUTES * 60000 ? "missed" : "pending";
}

// What is due right now for the loved one's app: time passed, within 2 hours,
// not done, not snoozed. `since` (ms) drops anything scheduled before it.
export function dueNow(reminders, log, now, { since = null } = {}) {
  const today = istDate(now);
  const out = [];
  for (const occ of occurrencesOn(reminders, today)) {
    if (since !== null && scheduledAt(occ.date, occ.time) < since) continue;
    const entry = entryFor(log, occ);
    if (statusOf(occ, entry, now) !== "pending") continue;
    if (entry && entry.until && Date.parse(entry.until) > now.getTime()) continue;
    out.push({ ...occ, key: keyOf(occ.reminderId, occ.date, occ.time), snoozes: (entry && entry.snoozes) || 0 });
  }
  return out;
}

// Writes an answer to the log (returns a new log; never mutates). `status` is
// "done" or "later". Done within 30 minutes is on time, else late. "Later" asks
// again in 15 minutes, at most 3 times; after that it is ignored.
export function applyAck(log, { reminderId, date, time, status, via = "tap" }, now) {
  const occ = { reminderId, date, time };
  const existing = entryFor(log, occ);
  const rest = (log || []).filter((e) => e !== existing);
  const base = existing || { reminderId, date, time, snoozes: 0 };
  if (status === "later") {
    if ((base.snoozes || 0) >= MAX_SNOOZES || base.status) return log || [];
    return [...rest, { ...base, snoozes: (base.snoozes || 0) + 1, until: new Date(now.getTime() + SNOOZE_MINUTES * 60000).toISOString(), via }];
  }
  const late = now.getTime() - scheduledAt(date, time) > ON_TIME_MINUTES * 60000;
  const { until, ...kept } = base;
  return [...rest, { ...kept, status: late ? "done_late" : "done_on_time", doneAt: now.toISOString(), via }];
}

// Occurrences in [fromDate, toDate] with their final status, oldest first.
export function occurrencesBetween(reminders, log, fromDate, toDate, now) {
  const out = [];
  for (let d = fromDate; d <= toDate; d = addDays(d, 1)) {
    for (const occ of occurrencesOn(reminders, d)) {
      const entry = entryFor(log, occ);
      out.push({ ...occ, status: statusOf(occ, entry, now), snoozes: (entry && entry.snoozes) || 0 });
    }
  }
  return out;
}

// Reminders (not medicines: those are asked at every check-in) that were not
// done since the last check-in, to ask about in the next one. At most `max`.
export function pendingForCheckin(reminders, log, now, lastCheckinAt = null, max = 2) {
  const today = istDate(now);
  const from = addDays(today, -1);
  const afterMs = lastCheckinAt ? Date.parse(lastCheckinAt) : 0;
  const seen = new Set();
  const out = [];
  for (const occ of occurrencesBetween(reminders, log, from, today, now)) {
    if (occ.type === "medicine") continue;
    if (!["missed", "pending"].includes(occ.status)) continue;
    if (scheduledAt(occ.date, occ.time) <= afterMs) continue;
    if (seen.has(occ.reminderId)) continue;
    seen.add(occ.reminderId);
    out.push({ reminderId: occ.reminderId, label: occ.label, type: occ.type, date: occ.date, time: occ.time });
  }
  return out.slice(0, max);
}

// For the Reminders theme: per reminder, over the last `days` days, how many days
// had a missed (or only late) occurrence. Only counts occurrences that are over.
export function reminderStats(reminders, log, now, days = 7) {
  const today = istDate(now);
  const from = addDays(today, -(days - 1));
  const byReminder = new Map();
  for (const occ of occurrencesBetween(reminders, log, from, today, now)) {
    if (["upcoming", "pending"].includes(occ.status)) continue;
    const s = byReminder.get(occ.reminderId) || { reminderId: occ.reminderId, label: occ.label, type: occ.type, scheduledDays: new Set(), missedDays: new Set(), lateDays: new Set() };
    s.scheduledDays.add(occ.date);
    if (occ.status === "missed") s.missedDays.add(occ.date);
    if (occ.status === "done_late") s.lateDays.add(occ.date);
    byReminder.set(occ.reminderId, s);
  }
  return [...byReminder.values()].map((s) => ({
    reminderId: s.reminderId, label: s.label, type: s.type, window: days,
    scheduledDays: s.scheduledDays.size, missedDays: s.missedDays.size, lateDays: s.lateDays.size,
  }));
}

const SEVERITY = { missed: 3, done_late: 2, done_on_time: 1 };

// The last `days` days per reminder for the family's Reminders trend: one cell per
// day, the worst thing that happened that day ("missed" > "done_late" > "done_on_time"),
// or null when nothing was scheduled or it is not over yet. Medicines are included.
export function reminderTrend(reminders, log, now, days = 7) {
  const today = istDate(now);
  const dates = Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
  const occs = occurrencesBetween(reminders, log, dates[0], today, now);
  return (reminders || []).map((r) => {
    const mine = occs.filter((o) => o.reminderId === r.id);
    const cells = dates.map((date) => {
      let worst = null;
      for (const o of mine.filter((x) => x.date === date)) {
        if ((SEVERITY[o.status] || 0) > (SEVERITY[worst] || 0)) worst = o.status;
      }
      return { date, status: worst };
    });
    return {
      reminderId: r.id, label: r.label, type: r.type, days: cells,
      done: cells.filter((c) => c.status === "done_on_time").length,
      late: cells.filter((c) => c.status === "done_late").length,
      missed: cells.filter((c) => c.status === "missed").length,
    };
  }).filter((t) => t.days.some((c) => c.status));
}

// A check-in answer "yes" to "Did you manage this today: X?" settles that reminder's
// missed occurrences of the last 2 days as done late. `answers`: [{ reminderId }].
export function settleFromCheckin(reminders, log, answers, now) {
  const today = istDate(now);
  let next = log || [];
  for (const { reminderId } of answers) {
    for (const occ of occurrencesBetween(reminders.filter((r) => r.id === reminderId), next, addDays(today, -1), today, now)) {
      if (occ.status === "missed" || occ.status === "pending") {
        const existing = entryFor(next, occ);
        next = [
          ...next.filter((e) => e !== existing),
          { ...(existing || { reminderId, date: occ.date, time: occ.time, snoozes: 0 }), status: "done_late", doneAt: now.toISOString(), via: "checkin" },
        ];
      }
    }
  }
  return next;
}

// Keeps the log small: the last 60 days only.
export function pruneLog(log, now, days = 60) {
  const cutoff = addDays(istDate(now), -days);
  return (log || []).filter((e) => e.date >= cutoff);
}

// Every reminder gets a `since` date: the day it was first saved. A reminder that
// was already saved keeps its own. So adding a reminder today is never judged on
// last week, and old data is not blamed for days before reminders were tracked.
export function stampSince(reminders, previous, today) {
  const was = new Map((previous || []).map((r) => [r.id, r.since]));
  return (reminders || []).map((r) => ({ ...r, since: r.since || was.get(r.id) || today }));
}
