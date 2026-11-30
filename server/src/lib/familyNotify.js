// Family notifications (spec 2.24). Pure: no Express, no file access, no network.
//
// The family's phone rings for things that need a person, not only a red card:
// instant alerts (urgent, safety, scam, missed medicine), a daily update at
// profile.familyUpdateTime, and a weekly note on Sundays. Loved-one reminder
// pushes go only to lovedOne devices; family pushes go only to family devices.
// Every push fires once per occurrence (the caller keeps a sent-key log like
// pushSent). Family-side text is English (family app convention).

import { HELPLINE } from "./themes.js";
import { istDate, istMinutes, weekdayOf, occurrencesBetween, scheduledAt } from "./reminders.js";

export const DEFAULT_FAMILY_TIME = "20:00";
export const FAMILY_URL = "/family";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Push subscriptions carry a role: "lovedOne" (reminder rings) or "family"
// (alerts). Anything missing or unknown counts as the loved one's phone, so
// phones subscribed before roles existed keep ringing for reminders.
export function cleanRole(v) {
  return v === "family" ? "family" : "lovedOne";
}

export function migrateSubscriptions(subs) {
  return (subs || []).map((s) => (s && s.role === "family" ? { ...s } : { ...(s || {}), role: "lovedOne" }));
}

export function lovedOneSubs(subs) {
  return (subs || []).filter((s) => (s && s.role === "family" ? false : true));
}

export function familySubs(subs) {
  return (subs || []).filter((s) => s && s.role === "family");
}

// Validated HH:MM, or null.
export function cleanFamilyTime(v) {
  return typeof v === "string" && HHMM.test(v) ? v : null;
}

export function familyUpdateTimeOf(profile) {
  return cleanFamilyTime(profile && profile.familyUpdateTime) || DEFAULT_FAMILY_TIME;
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// True when the check-in mentions a call asking for an OTP or bank details.
// Prompt 1 sets record.flags.scam; the transcript fallback keeps the alert
// working on words alone (and is what the tests use).
const SCAM_HITS = [
  "otp",
  "one time password",
  "one-time password",
  "cvv",
  "upi pin",
  "bank details",
  "bank account",
  "account number",
  "kyc",
  "lottery",
  "prize money",
  "ओटीपी",
  "बैंक",
];

export function hasScam(checkin) {
  const record = (checkin && checkin.record) || {};
  if (record.flags && record.flags.scam === true) return true;
  if (record.scam === true) return true;
  for (const t of (checkin && checkin.turns) || []) {
    const hay = `${t.transcript || ""} ${t.englishTranscript || ""}`.toLowerCase();
    if (SCAM_HITS.some((h) => hay.includes(h))) return true;
  }
  return false;
}

// Instant alerts for one saved check-in. Each carries its once-only sent key.
export function instantFamilyAlerts({ checkin, profile } = {}) {
  if (!checkin) return [];
  const parent = (profile && profile.parentCallName) || "Maa";
  const out = [];
  const record = checkin.record || {};
  const signals = checkin.signals || {};
  if (record.urgent) {
    const words = (record.urgentWords || []).join(", ");
    out.push({
      key: `instant:${checkin.id}:urgent`,
      type: "urgent",
      title: `Urgent — ${parent} may need help now`,
      body: words ? `${parent} said "${words}". Please call now.` : `${parent} may need help. Please call now.`,
    });
  }
  if (typeof signals.safetyConcern === "number" && signals.safetyConcern >= 0.6) {
    out.push({
      key: `instant:${checkin.id}:safety`,
      type: "safety",
      title: `${parent} said something worrying`,
      body: `${parent} said something worrying. Please call them now. ${HELPLINE.name} helpline: ${HELPLINE.number} (${HELPLINE.note}).`,
    });
  }
  if (hasScam(checkin)) {
    out.push({
      key: `instant:${checkin.id}:scam`,
      type: "scam",
      title: "Possible scam call",
      body: `${parent} mentioned a call asking for an OTP or bank details.`,
    });
  }
  return out;
}

// Medicine occurrences that turned "missed" (not done within 2 h). Only today's
// and yesterday's, scheduled in the last 24 h, so an old log never re-rings.
export function missedMedicineAlerts({ reminders, log, now, profile } = {}) {
  const parent = (profile && profile.parentCallName) || "Maa";
  if (!reminders || !now) return [];
  const today = istDate(now);
  const out = [];
  for (const occ of occurrencesBetween(reminders, log || [], today, today, now)) {
    if (occ.type !== "medicine" || occ.status !== "missed") continue;
    if (now.getTime() - scheduledAt(occ.date, occ.time) > 24 * 60 * 60 * 1000) continue;
    out.push({
      key: `missed-med:${occ.reminderId}@${occ.date}@${occ.time}`,
      type: "medicine_missed",
      reminderId: occ.reminderId,
      date: occ.date,
      time: occ.time,
      title: `${occ.label} missed`,
      body: `${parent} missed ${occ.label} at ${occ.time}.`,
    });
  }
  return out;
}

function listOf(v) {
  if (v == null) return [];
  const arr = Array.isArray(v) ? v : [v];
  return arr
    .map((x) => {
      if (typeof x === "string") return x.trim();
      if (x && typeof x === "object") return String(x.text || x.question || x.label || "").trim();
      return "";
    })
    .filter(Boolean)
    .slice(0, 3);
}

// Today's one-screen update for the family (English). Built from the saved
// summary plus mood/sleep/pain highlights, reminders done/missed, and the
// questions they asked (record.askedQuestions) and requests (record.requests).
export function dailyUpdateText({ profile, checkin, reminders, log, now } = {}) {
  const parent = (profile && profile.parentCallName) || "Maa";
  if (!checkin) return `${parent} hasn't talked with Orlo today.`;
  const record = checkin.record || {};
  const signals = checkin.signals || {};
  const bits = [checkin.summary || `${parent} talked with Orlo today.`];
  const extra = [];
  if (typeof signals.mood === "number" && signals.mood <= 1) extra.push("sounded low");
  if (signals.sleepPoor >= 0.8 || signals.sleep === 0) extra.push("slept badly");
  if ((record.pain || []).length > 0) extra.push(`mentioned ${(record.pain[0] && record.pain[0].bodyPart) || ""} pain`.trim());
  if (extra.length) bits.push(`${parent} ${extra.join(", ")}.`);
  if (reminders && now) {
    const today = istDate(now);
    const occs = occurrencesBetween(reminders, log || [], today, today, now).filter((o) => o.status !== "upcoming" && o.status !== "pending");
    const done = occs.filter((o) => o.status === "done_on_time" || o.status === "done_late").length;
    const missed = occs.filter((o) => o.status === "missed").length;
    if (occs.length > 0) bits.push(`Reminders: ${done} of ${occs.length} done${missed ? `, ${missed} missed` : ""}.`);
  }
  const asked = listOf(record.askedQuestions);
  const requests = listOf(record.requests);
  if (asked.length) bits.push(`${parent} asked: "${asked.join('"; "')}".`);
  if (requests.length) bits.push(`Asked for: ${requests.join("; ")}.`);
  return bits.join(" ").replace(/\s+/g, " ").trim().slice(0, 500);
}

export const dailyKey = (date) => `daily@${date}`;
export const weeklyKey = (date) => `weekly@${date}`;

// The daily update is due once today's familyUpdateTime has passed.
export function shouldSendDaily(now, profile, sent) {
  if (!now) return false;
  const done = new Set(sent || []);
  const today = istDate(now);
  if (done.has(dailyKey(today))) return false;
  return istMinutes(now) >= toMinutes(familyUpdateTimeOf(profile));
}

// The weekly note goes out on Sundays at the same time, once.
export function shouldSendWeekly(now, profile, sent) {
  if (!now) return false;
  const done = new Set(sent || []);
  const today = istDate(now);
  if (weekdayOf(today) !== 0) return false;
  if (done.has(weeklyKey(today))) return false;
  return istMinutes(now) >= toMinutes(familyUpdateTimeOf(profile));
}

// The weekly text GET /api/weekly stored: db.weeklyNotes[isoWeek] = { text, by, at }.
// The newest note wins. Null when there is none: the tick then skips quietly.
export function weeklyNoteText(db) {
  if (!db || typeof db !== "object") return null;
  const notes = db.weeklyNotes && typeof db.weeklyNotes === "object" ? Object.values(db.weeklyNotes) : [];
  const newest = notes
    .filter((n) => n && typeof n.text === "string" && n.text.trim())
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")))[0];
  const cand =
    (newest && newest.text) ||
    (typeof db.weeklyNote === "string" && db.weeklyNote) ||
    (db.weeklyNote && typeof db.weeklyNote.text === "string" && db.weeklyNote.text) ||
    null;
  return cand && cand.trim() ? cand.trim() : null;
}

export function weeklyPushText({ profile, note } = {}) {
  const parent = (profile && profile.parentCallName) || "Maa";
  const first = String(note || "").split("\n")[0].slice(0, 160);
  return first ? `${parent}'s weekly note is ready: ${first}` : `${parent}'s weekly note is ready.`;
}

// What the service worker shows. Tapping opens the family app.
export function familyPayload({ title, body, tag }) {
  return { title: title || "Orlo", body: body || "", url: FAMILY_URL, tag: tag || "family" };
}

// Keeps the family sent-key log small: date keys from the last 14 days,
// instant keys capped at the 200 most recent.
export function pruneFamilySent(sent, today) {
  const list = sent || [];
  let cutoff = today;
  try {
    cutoff = istDate(new Date(new Date(`${today}T12:00:00+05:30`).getTime() - 13 * 86400000));
  } catch {
    cutoff = today;
  }
  const dated = [];
  const instant = [];
  for (const k of list) {
    const m = /@(\d{4}-\d{2}-\d{2})/.exec(String(k));
    if (m) {
      if (m[1] >= cutoff) dated.push(k);
    } else {
      instant.push(k);
    }
  }
  return [...dated, ...instant.slice(-200)];
}
