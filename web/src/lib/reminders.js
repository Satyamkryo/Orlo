// Reminders for anything (spec 1.17), client side. Pure: no React, no I/O.
// The profile keeps `reminders` (all types) next to `medicines` (the medicine
// subset, so check-ins and older data keep working). Profiles saved before
// reminders existed have only `medicines`; remindersOf() derives from them.

export const REMINDER_TYPES = [
  { id: "medicine", label: "Medicine", defaultLabel: "" },
  { id: "water", label: "Water", defaultLabel: "Drink water" },
  { id: "meal", label: "Meal", defaultLabel: "Have a meal" },
  { id: "walk", label: "Walk", defaultLabel: "Evening walk" },
  { id: "exercise", label: "Exercise", defaultLabel: "Exercises" },
  { id: "sugar_check", label: "Sugar check", defaultLabel: "Sugar check" },
  { id: "bp_check", label: "BP check", defaultLabel: "BP check" },
  { id: "appointment", label: "Appointment", defaultLabel: "Appointment" },
  { id: "call", label: "Call someone", defaultLabel: "" },
  { id: "custom", label: "Custom", defaultLabel: "" },
];

export const TIME_PRESETS = [
  { id: "morning", label: "Morning", time: "08:00" },
  { id: "afternoon", label: "Afternoon", time: "14:00" },
  { id: "night", label: "Night", time: "20:00" },
];

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function typeLabel(type) {
  const found = REMINDER_TYPES.find((t) => t.id === type);
  return found ? found.label : "Reminder";
}

export function dayLetter(d) {
  return DAY_LETTERS[d];
}

export function dayName(d) {
  return DAY_NAMES[d];
}

// "08:00" -> "8:00 AM"
export function timeLabel(hhmm) {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm || "";
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function daysLabel(days) {
  const list = Array.isArray(days) && days.length > 0 ? [...days].sort() : ALL_DAYS;
  if (list.length === 7) return "Every day";
  return list.map(dayName).join(", ");
}

export function newReminderId() {
  return `r${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

// The reminder list for a profile: its own `reminders`, or one per medicine.
export function remindersOf(profile) {
  if (profile && Array.isArray(profile.reminders)) return profile.reminders;
  return ((profile && profile.medicines) || []).map((m) => ({
    id: `med_${m.id}`,
    type: "medicine",
    label: m.name,
    times: [m.time],
    days: ALL_DAYS,
    ...(m.dose ? { note: m.dose } : {}),
    medicineId: m.id,
  }));
}

// A profile with the given reminders. Medicine reminders are mirrored into
// `medicines` (one entry each, first time) so the check-in keeps asking.
export function withReminders(profile, reminders) {
  const medicines = reminders
    .filter((r) => r.type === "medicine")
    .map((r, i) => ({
      id: r.medicineId || `m${i + 1}_${r.id}`.slice(0, 40),
      name: r.label,
      dose: r.note || "",
      time: r.times[0],
    }));
  const fixed = reminders.map((r, i) =>
    r.type === "medicine" ? { ...r, medicineId: medicines[reminders.filter((x) => x.type === "medicine").indexOf(r)].id } : r
  );
  return { ...profile, medicines, reminders: fixed };
}

// Next due occurrence on `now`'s date: reminder times that have passed.
// `day` is 0-6 (Sunday = 0). Used by the loved one's app (ReminderPrompt).
export function occurrencesDue(reminders, now, todayDate, day) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out = [];
  for (const r of reminders) {
    if (r.date && r.date !== todayDate) continue;
    if (!r.date && r.days && !r.days.includes(day)) continue;
    for (const time of r.times) {
      const [h, m] = time.split(":").map(Number);
      if (h * 60 + m <= nowMin) out.push({ key: `${r.id}@${time}`, reminder: r, time });
    }
  }
  return out;
}
