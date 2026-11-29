// Reminders for anything (spec 1.17). Saved on the profile next to `medicines`,
// which stays as the medicine-type subset so older code and data keep working.

export const REMINDER_TYPES = [
  "medicine", "water", "meal", "walk", "exercise", "sugar_check", "bp_check", "appointment", "call", "custom",
];

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_REMINDERS = 20;

// Returns an error message, or null when the list is fine (or absent).
export function validateReminders(list) {
  if (list == null) return null;
  if (!Array.isArray(list)) return "reminders must be an array.";
  if (list.length > MAX_REMINDERS) return `reminders can have at most ${MAX_REMINDERS} items.`;
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r || typeof r !== "object") return `reminders[${i}] must be an object.`;
    if (typeof r.id !== "string" || !r.id.trim()) return `reminders[${i}].id must be a non-empty string.`;
    if (seen.has(r.id.trim())) return `reminders[${i}].id is duplicated.`;
    seen.add(r.id.trim());
    if (!REMINDER_TYPES.includes(r.type)) return `reminders[${i}].type must be one of: ${REMINDER_TYPES.join(", ")}.`;
    if (typeof r.label !== "string" || !r.label.trim()) return `reminders[${i}].label must be a non-empty string.`;
    if (!Array.isArray(r.times) || r.times.length === 0 || r.times.some((t) => !HHMM.test(t))) {
      return `reminders[${i}].times must be a list of HH:MM.`;
    }
    if (r.days != null && (!Array.isArray(r.days) || r.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6))) {
      return `reminders[${i}].days must be a list of 0-6.`;
    }
    if (r.date != null && !DATE.test(r.date)) return `reminders[${i}].date must be YYYY-MM-DD.`;
    if (r.since != null && !DATE.test(r.since)) return `reminders[${i}].since must be YYYY-MM-DD.`;
    if (r.note != null && typeof r.note !== "string") return `reminders[${i}].note must be a string.`;
  }
  return null;
}

export function normalizeReminders(list) {
  return (list || []).map((r) => ({
    id: r.id.trim(),
    type: r.type,
    label: r.label.trim(),
    times: [...new Set(r.times)].sort(),
    days: r.days ? [...new Set(r.days)].sort() : [0, 1, 2, 3, 4, 5, 6],
    ...(r.date ? { date: r.date } : {}),
    // The day tracking began, so a new reminder is never judged on days before it existed.
    ...(r.since ? { since: r.since } : {}),
    ...(typeof r.note === "string" && r.note.trim() ? { note: r.note.trim() } : {}),
    ...(typeof r.medicineId === "string" && r.medicineId ? { medicineId: r.medicineId } : {}),
  }));
}
