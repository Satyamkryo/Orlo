// Allowed values for the Round 3 profile fields (spec 1.13).
// Situations only change which questions are eligible; they are never spoken or shown to the loved one.

export const RELATIONSHIPS = [
  "mother",
  "father",
  "grandmother",
  "grandfather",
  "spouse",
  "sibling",
  "friend",
  "relative",
  "other",
];

export const SITUATIONS = [
  "old_age",
  "lives_alone",
  "diabetes",
  "heart",
  "blood_pressure",
  "kidney",
  "cancer_care",
  "after_surgery",
  "after_hospital",
  "memory_changes",
  "low_mood",
  "mobility",
  "breathing",
  "pregnancy",
  "other",
];

// Fills the Round 3 fields on profiles saved before they existed.
export function migrateProfile(profile) {
  if (!profile || typeof profile !== "object") return profile;
  const next = { ...profile };
  if (!RELATIONSHIPS.includes(next.relationship)) next.relationship = null;
  next.parentPhone = typeof next.parentPhone === "string" && next.parentPhone.trim() ? next.parentPhone.trim() : null;
  next.situations = Array.isArray(next.situations) ? next.situations.filter((s) => SITUATIONS.includes(s)) : [];
  if (typeof next.familyUpdateTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(next.familyUpdateTime)) {
    next.familyUpdateTime = "20:00";
  }
  return next;
}
