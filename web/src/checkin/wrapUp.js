// When the agent check-in may wrap up early (spec 2.23). Pure: no React.
//
// Someone who answers two open questions in a word or two does not want to
// talk today, so Orlo thanks them and saves. Two rules keep this from cutting
// the talk short:
//   - medicine and reminder answers never count: "yes" is the full answer there;
//   - the basics are always asked first: every reminder (medicines included),
//     food and going out. Only the questions after them can be skipped.
// The same rule lives in server/src/lib/agenda.js (wrapUpEarly).

const YES_NO = new Set(["ask_med", "ask_rem_done"]);
export const BASICS = ["ask_meal", "ask_outing"];

const baseId = (a) => String((a && (a.agendaId || a.questionId)) || "").split(":")[0];
const wordCount = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;

// `answers`: the turns so far ({ agendaId | questionId, transcript }).
// `planned`: the ids planned for today, so a basic that is not on the plan
// does not block the wrap-up.
export function shouldWrapUp(answers = [], planned = []) {
  const list = answers || [];
  const answeredIds = new Set(list.map(baseId));
  const plannedIds = new Set((planned || []).map((id) => String(id || "").split(":")[0]));
  const basicsPending = BASICS.some((id) => (plannedIds.size === 0 || plannedIds.has(id)) && !answeredIds.has(id));
  if (basicsPending) return false;
  const open = list.filter((a) => !YES_NO.has(baseId(a)) && String(a.transcript || "").trim().length > 0);
  if (open.length < 2) return false;
  return open.slice(-2).every((a) => wordCount(a.transcript) <= 2);
}
