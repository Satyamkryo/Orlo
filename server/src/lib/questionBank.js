// The reviewed question bank (spec 1.16, 2.21). Pure data and helpers.
//
// Every question Orlo can ask the loved one is listed here and has a line in all
// 11 languages (web/src/i18n/linesBank.js). A model never writes a question: the
// daily plan only picks ids from this list, so the answers stay comparable over
// time and every line has been checked.
//
// Rules for every entry: one thing at a time, 12 words or fewer in English,
// no medical terms, never alarming or leading, answerable by a short spoken reply.
// The `when` text is only ever shown to the picking model, never to the loved one.

// kind: "core" daily-life | "followup" | "wellbeing" | "condition" | "reminder"
// answer: how the loved one replies ("open": a few words)
export const BANK = [
  // Core daily-life questions. Food and going out are asked every day because the
  // eating and staying-in alerts need an answer from each check-in; sleep and how
  // they feel take turns, so every topic is covered at least every 2 days.
  { id: "ask_meal", topic: "food", kind: "core", answer: "open", cooldownDays: 0, daily: true },
  { id: "ask_outing", topic: "people", kind: "core", answer: "open", cooldownDays: 0, daily: true },
  { id: "ask_sleep", topic: "sleep", kind: "core", answer: "open", cooldownDays: 1 },
  { id: "ask_feeling", topic: "feeling", kind: "core", answer: "open", cooldownDays: 1 },

  // Follow-ups: yesterday's topic, or a signal drifting from their own normal.
  { id: "fu_pain_better", topic: "pain", kind: "followup", answer: "open", cooldownDays: 2, followsUp: "pain", when: "They mentioned pain at the last check-in" },
  { id: "fu_eat_better", topic: "food", kind: "followup", answer: "open", cooldownDays: 2, followsUp: "eating", when: "They ate little or were not hungry at the last check-in" },
  { id: "fu_sleep", topic: "sleep", kind: "followup", answer: "open", cooldownDays: 2, followsUp: "sleep", when: "They have slept badly on several recent nights" },
  { id: "fu_call", topic: "people", kind: "followup", answer: "open", cooldownDays: 3, followsUp: "people", when: "They have stayed home or sounded lonely on several recent days" },

  // Light wellbeing questions, everyday talk, never scored or shown as a test.
  // At most one a day, rotating.
  { id: "wb_enjoy", topic: "wellbeing", kind: "wellbeing", answer: "open", cooldownDays: 3, when: "Gentle check on whether they enjoyed anything" },
  { id: "wb_lonely", topic: "wellbeing", kind: "wellbeing", answer: "open", cooldownDays: 3, when: "Gentle check on loneliness, most useful if they live alone" },
  { id: "wb_worry", topic: "wellbeing", kind: "wellbeing", answer: "open", cooldownDays: 3, when: "Gentle check on whether something is worrying them" },
  { id: "wb_energy", topic: "wellbeing", kind: "wellbeing", answer: "open", cooldownDays: 3, when: "Gentle check on energy, most useful if they seem tired" },
  { id: "wb_laugh", topic: "wellbeing", kind: "wellbeing", answer: "open", cooldownDays: 3, when: "Light question about laughing, a positive note" },

  // Condition topics, only for the situations the family chose (never spoken aloud as a condition).
  { id: "cd_sugar", topic: "condition", kind: "condition", answer: "open", cooldownDays: 1, situations: ["diabetes"], when: "Daily sugar reading for someone who checks it" },
  { id: "cd_bp", topic: "condition", kind: "condition", answer: "open", cooldownDays: 1, situations: ["blood_pressure", "heart"], when: "Daily blood pressure reading for someone who checks it" },
  { id: "cd_swelling", topic: "condition", kind: "condition", answer: "open", cooldownDays: 2, situations: ["heart", "kidney"], when: "Swelling in the feet" },
  { id: "cd_recovery", topic: "condition", kind: "condition", answer: "open", cooldownDays: 2, situations: ["after_surgery", "after_hospital", "cancer_care"], when: "How they feel after treatment" },
  { id: "cd_breath", topic: "condition", kind: "condition", answer: "open", cooldownDays: 2, situations: ["breathing", "heart"], when: "Ease of breathing" },
  { id: "cd_walk", topic: "condition", kind: "condition", answer: "open", cooldownDays: 2, situations: ["mobility", "old_age"], when: "Moving around the house" },

  // Asked for a reminder that was not marked done since the last check-in. One fixed template for every type.
  { id: "ask_rem_done", topic: "reminder", kind: "reminder", answer: "open", cooldownDays: 0 },
];

// Fixed questions that are not picked (the planner always adds them).
export const FIXED = { medicine: "ask_med", anything: "ask_anything" };

const BY_ID = new Map(BANK.map((q) => [q.id, q]));

export const bankEntry = (id) => BY_ID.get(id) || null;
export const BANK_IDS = BANK.map((q) => q.id);

// Plan entries look like "ask_meal", "ask_med:m1" or "ask_rem_done:r2".
export function planId(entry) {
  return String(entry || "").split(":")[0];
}

export function isKnownPlanEntry(entry) {
  const id = planId(entry);
  return id === FIXED.medicine || id === FIXED.anything || BY_ID.has(id);
}
