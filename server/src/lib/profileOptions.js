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

export const RELATIONSHIP_OTHER_MAX = 40;
export const SITUATION_OTHER_MAX = 80;

// Trimmed free text, or null when empty or not a string.
export function otherText(value, max) {
  if (typeof value !== "string") return null;
  const v = value.replace(/\s+/g, " ").trim().slice(0, max);
  return v || null;
}

// Fills the Round 3 fields on profiles saved before they existed.
export function migrateProfile(profile) {
  if (!profile || typeof profile !== "object") return profile;
  const next = { ...profile };
  if (!RELATIONSHIPS.includes(next.relationship)) next.relationship = null;
  next.parentPhone = typeof next.parentPhone === "string" && next.parentPhone.trim() ? next.parentPhone.trim() : null;
  next.situations = Array.isArray(next.situations) ? next.situations.filter((s) => SITUATIONS.includes(s)) : [];
  // The family's own words for "Someone else" / "Something else".
  next.relationshipOther = next.relationship === "other" ? otherText(next.relationshipOther, RELATIONSHIP_OTHER_MAX) : null;
  next.situationOther = next.situations.includes("other") ? otherText(next.situationOther, SITUATION_OTHER_MAX) : null;
  if (typeof next.familyUpdateTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(next.familyUpdateTime)) {
    next.familyUpdateTime = "20:00";
  }
  return next;
}
