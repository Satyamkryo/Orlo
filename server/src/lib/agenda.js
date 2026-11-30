// Today's agent agenda (spec 2.23). Pure: no Express, no file access, no network.
//
// Code decides WHAT the check-in must cover; the model only phrases it.
// The agenda is built from the same reviewed bank and rules as the plan
// (planner.js eligibility and cooldowns), so the data stays comparable:
//
//   - every active reminder due today or missed since the last check-in
//     (one item each; medicines keep the existing confirm step),
//   - 2-3 caring topics (food, sleep, feeling, pain, people, going out),
//     skipping topics asked in the last 2 days unless a signal needs them,
//   - total 5-7 items, about 2 minutes.
//
// Stored per check-in as `agenda: [{ id, kind, topic, reminderId? }]` and
// `covered: [id]`.

import { buildPlan } from "./planner.js";
import { bankEntry, FIXED } from "./questionBank.js";
import { remindersOf } from "./reminders.js";

export function buildAgenda({ profile = {}, history = [], now = new Date(), pending = [], picks = null } = {}) {
  const plan = buildPlan({ profile, history, now, pending, picks });
  const byReminder = new Map(remindersOf(profile).map((r) => [r.id, r]));
  const meds = new Map(((profile && profile.medicines) || []).map((m) => [m.id, m]));
  const agenda = [];
  for (const entry of plan) {
    const [id, ref] = String(entry).split(":");
    if (id === FIXED.medicine) {
      const med = meds.get(ref);
      if (!med) continue;
      agenda.push({ id: entry, kind: "medicine", topic: "medicine", medicineId: med.id, label: med.name });
    } else if (id === "ask_rem_done") {
      const r = byReminder.get(ref);
      if (!r) continue;
      agenda.push({ id: entry, kind: "reminder", topic: r.type || "reminder", reminderId: r.id, label: r.label });
    } else if (id === FIXED.anything) {
      agenda.push({ id, kind: "open", topic: "anything" });
    } else {
      const q = bankEntry(id);
      if (!q) continue;
      agenda.push({ id, kind: q.kind, topic: q.topic });
    }
  }
  return agenda;
}

// Wrap up early when the last two open answers were both very short (a word
// or two each): the person does not want to talk today. Empty answers and the
// yes/no answers to medicines and reminders do not count, and food and going
// out (when planned) are always asked first. Same rule as
// web/src/checkin/wrapUp.js.
const YES_NO = new Set(["ask_med", "ask_rem_done"]);
const BASICS = ["ask_meal", "ask_outing"];
export function wrapUpEarly(answers = [], planned = []) {
  const baseId = (a) => String((a && (a.agendaId || a.questionId)) || "").split(":")[0];
  const list = answers || [];
  const answered = new Set(list.map(baseId));
  const plan = new Set((planned || []).map((id) => String(id || "").split(":")[0]));
  if (BASICS.some((id) => (plan.size === 0 || plan.has(id)) && !answered.has(id))) return false;
  const said = list.filter((a) => !YES_NO.has(baseId(a)) && String(a.transcript || "").trim().length > 0);
  if (said.length < 2) return false;
  const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
  return said.slice(-2).every((a) => words(a.transcript) <= 2);
}

// The next agenda item after `currentId` that is not yet covered, or null.
export function nextUncovered(agenda = [], covered = [], currentId = null) {
  const done = new Set(covered || []);
  if (currentId) done.add(currentId);
  return (agenda || []).map((a) => a.id).find((id) => !done.has(id)) || null;
}
