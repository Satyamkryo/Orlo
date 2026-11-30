// Choices for the profile form (spec 1.13). Ids match server/src/lib/profileOptions.js.

export const CALL_NAMES = ["Maa", "Papa", "Dadi", "Dada", "Nani", "Nana", "Amma", "Appa", "Aai", "Baba", "Ammi", "Abbu"];

export const RELATIONSHIPS = [
  ["mother", "Mother"],
  ["father", "Father"],
  ["grandmother", "Grandmother"],
  ["grandfather", "Grandfather"],
  ["spouse", "Spouse"],
  ["sibling", "Sibling"],
  ["friend", "Friend"],
  ["relative", "Relative"],
  ["other", "Someone else"],
];

export const SITUATIONS = [
  ["old_age", "Older age"],
  ["lives_alone", "Lives alone"],
  ["diabetes", "Diabetes"],
  ["heart", "Heart"],
  ["blood_pressure", "Blood pressure"],
  ["kidney", "Kidney"],
  ["cancer_care", "Cancer care"],
  ["after_surgery", "After surgery"],
  ["after_hospital", "After a hospital stay"],
  ["memory_changes", "Memory changes"],
  ["low_mood", "Low mood"],
  ["mobility", "Moving about"],
  ["breathing", "Breathing"],
  ["pregnancy", "Pregnancy"],
  ["other", "Something else"],
];

// Limits for the family's own words after "Someone else" / "Something else".
export const RELATIONSHIP_OTHER_MAX = 40;
export const SITUATION_OTHER_MAX = 80;

// What to show for the relationship / situations, using the family's own words for "other".
export function relationshipLabel(form) {
  if (!form || !form.relationship) return "";
  if (form.relationship === "other" && form.relationshipOther && form.relationshipOther.trim()) return form.relationshipOther.trim();
  const found = RELATIONSHIPS.find(([id]) => id === form.relationship);
  return found ? found[1] : "";
}

export function situationsLabel(form) {
  return ((form && form.situations) || [])
    .map((id) => {
      if (id === "other" && form.situationOther && form.situationOther.trim()) return form.situationOther.trim();
      const found = SITUATIONS.find(([key]) => key === id);
      return found ? found[1] : "";
    })
    .filter(Boolean)
    .join(", ");
}

// The loved one's phone is optional. Empty is fine; otherwise digits with an optional +
// (spaces, dashes and brackets allowed). Matches the server (routes/profile.js).
export function phoneOk(value) {
  const v = String(value || "").trim();
  if (!v) return true;
  return /^\+?\d{6,15}$/.test(v.replace(/[\s()-]/g, ""));
}
