import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { RELATIONSHIPS, SITUATIONS, RELATIONSHIP_OTHER_MAX, SITUATION_OTHER_MAX, otherText } from "../lib/profileOptions.js";
import { validateReminders, normalizeReminders } from "../lib/reminderOptions.js";
import { remindersOf, stampSince, istDate } from "../lib/reminders.js";
import { ensureReminderQuestions } from "../lib/reminderQuestions.js";

export const SUPPORTED_LANGS = [
  "en-IN",
  "hi-IN",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "od-IN",
];

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function bad(res, message) {
  return res.status(400).json({ error: { code: "BAD_REQUEST", message } });
}

function nonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

// The loved one's phone is optional. Like childPhone it is a string, but when given it must
// look like a number, because the family's "Call" button dials it. Returns the compact number or null.
export function cleanPhone(v) {
  if (typeof v !== "string") return null;
  const compact = v.replace(/[\s()-]/g, "");
  return /^\+?\d{6,15}$/.test(compact) ? compact : null;
}

export function validateProfile(body) {
  if (!body || typeof body !== "object") return "Profile must be an object.";
  if (!nonEmptyString(body.parentName)) return "parentName must be a non-empty string.";
  if (!nonEmptyString(body.parentCallName)) return "parentCallName must be a non-empty string.";
  if (!nonEmptyString(body.childName)) return "childName must be a non-empty string.";
  if (!nonEmptyString(body.childPhone)) return "childPhone must be a non-empty string.";
  if (!SUPPORTED_LANGS.includes(body.language)) {
    return `language must be one of: ${SUPPORTED_LANGS.join(", ")}.`;
  }
  if (!HHMM.test(body.checkinTime || "")) return "checkinTime must be HH:MM.";
  if (body.familyUpdateTime != null && !HHMM.test(body.familyUpdateTime)) {
    return "familyUpdateTime must be HH:MM.";
  }
  if (!Array.isArray(body.medicines)) return "medicines must be an array.";
  const seen = new Set();
  for (let i = 0; i < body.medicines.length; i++) {
    const m = body.medicines[i];
    if (!m || typeof m !== "object") return `medicines[${i}] must be an object.`;
    const id = nonEmptyString(m.id) ? m.id.trim() : `m${i + 1}`;
    if (seen.has(id)) return `medicines[${i}].id is duplicated.`;
    seen.add(id);
    if (!nonEmptyString(m.name)) return `medicines[${i}].name must be a non-empty string.`;
    if (!HHMM.test(m.time || "")) return `medicines[${i}].time must be HH:MM.`;
    if (m.dose !== undefined && typeof m.dose !== "string") {
      return `medicines[${i}].dose must be a string.`;
    }
  }
  if (body.parentPhone != null && body.parentPhone !== "" && !cleanPhone(body.parentPhone)) {
    return "parentPhone must be a phone number (digits, optional +) or empty.";
  }
  if (body.relationship != null && !RELATIONSHIPS.includes(body.relationship)) {
    return `relationship must be one of: ${RELATIONSHIPS.join(", ")}.`;
  }
  if (body.situations != null) {
    if (!Array.isArray(body.situations) || body.situations.some((s) => !SITUATIONS.includes(s))) {
      return `situations must be a list of: ${SITUATIONS.join(", ")}.`;
    }
  }
  if (body.relationshipOther != null && (typeof body.relationshipOther !== "string" || body.relationshipOther.trim().length > RELATIONSHIP_OTHER_MAX)) {
    return `relationshipOther must be text of up to ${RELATIONSHIP_OTHER_MAX} characters.`;
  }
  if (body.situationOther != null && (typeof body.situationOther !== "string" || body.situationOther.trim().length > SITUATION_OTHER_MAX)) {
    return `situationOther must be text of up to ${SITUATION_OTHER_MAX} characters.`;
  }
  return validateReminders(body.reminders);
}

export function normalizeProfile(body) {
  return {
    parentName: body.parentName.trim(),
    parentCallName: body.parentCallName.trim(),
    childName: body.childName.trim(),
    childPhone: body.childPhone.trim(),
    parentPhone: cleanPhone(body.parentPhone),
    relationship: body.relationship || null,
    situations: [...new Set(body.situations || [])],
    // The family's own words when they picked "Someone else" / "Something else".
    relationshipOther: body.relationship === "other" ? otherText(body.relationshipOther, RELATIONSHIP_OTHER_MAX) : null,
    situationOther: (body.situations || []).includes("other") ? otherText(body.situationOther, SITUATION_OTHER_MAX) : null,
    // Absent means "derive from medicines" (the client does that).
    ...(Array.isArray(body.reminders) ? { reminders: normalizeReminders(body.reminders) } : {}),
    language: body.language,
    checkinTime: body.checkinTime,
    familyUpdateTime: HHMM.test(body.familyUpdateTime || "") ? body.familyUpdateTime : "20:00",
    medicines: body.medicines.map((m, i) => ({
      id: nonEmptyString(m.id) ? m.id.trim() : `m${i + 1}`,
      name: m.name.trim(),
      dose: typeof m.dose === "string" ? m.dose : "",
      time: m.time,
    })),
  };
}

export const profileRouter = Router();

profileRouter.get("/profile", async (_req, res) => {
  try {
    const db = await readDb();
    if (!db || !db.profile) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "No profile yet." } });
    }
    return res.json(db.profile);
  } catch (err) {
    console.warn("[profile] get failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not read profile." } });
  }
});

profileRouter.put("/profile", async (req, res) => {
  const err = validateProfile(req.body);
  if (err) return bad(res, err);
  let oldProfile = null;
  try {
    oldProfile = ((await readDb()) || {}).profile || null;
  } catch {
    oldProfile = null;
  }
  try {
    const normalized = normalizeProfile(req.body);
    let profile = normalized;
    await updateDb((db) => {
      // Reminders: the client's list, or one per medicine. Each is tracked from the
      // day it first appears, so a new reminder is never judged on earlier days.
      const today = istDate(new Date());
      const list = Array.isArray(normalized.reminders) ? normalized.reminders : remindersOf(normalized);
      profile = { ...normalized, reminders: stampSince(list, (db.profile && db.profile.reminders) || [], today) };
      return {
        ...db,
        profile,
        // First successful setup completes onboarding.
        state: { onboarded: false, linked: false, demo: false, ...(db.state || {}), onboarded: true },
      };
    });
    // Never blocks the save: questions are written back when ready.
    void ensureReminderQuestions({ oldProfile, newProfile: profile });
    return res.json(profile);
  } catch (e) {
    console.warn("[profile] put failed:", e.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not save profile." } });
  }
});
