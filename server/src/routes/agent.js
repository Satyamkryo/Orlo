// The agent conversation endpoints (spec 2.23). The model phrases; code
// decides what must be covered and guards every line. Both calls count
// against the daily Sarvam cap; without a key (or at the cap) they answer
// with the safe fallback so the check-in never waits.

import { Router } from "express";
import { readDb } from "../lib/store.js";
import { buildAgenda } from "../lib/agenda.js";
import { planOpening, turnReply } from "../lib/agent.js";
import { remindersOf, pendingForCheckin } from "../lib/reminders.js";
import { SUPPORTED_LANGS } from "./profile.js";

export const agentRouter = Router();

const isIdList = (v) => Array.isArray(v) && v.every((id) => typeof id === "string" && id.length <= 80);

function cleanAgenda(v) {
  if (!Array.isArray(v)) return null;
  const out = [];
  for (const a of v) {
    if (!a || typeof a !== "object") return null;
    if (typeof a.id !== "string" || !a.id.trim() || a.id.length > 80) return null;
    if (typeof a.kind !== "string" || typeof a.topic !== "string") return null;
    const item = { id: a.id, kind: a.kind, topic: a.topic };
    if (typeof a.reminderId === "string" && a.reminderId.length <= 60) item.reminderId = a.reminderId;
    if (typeof a.medicineId === "string" && a.medicineId.length <= 60) item.medicineId = a.medicineId;
    if (typeof a.label === "string" && a.label.length <= 120) item.label = a.label;
    out.push(item);
  }
  return out.length > 0 && out.length <= 12 ? out : null;
}

function badRequest(res, message) {
  return res.status(400).json({ error: { code: "BAD_REQUEST", message } });
}

// POST /api/agent/plan -> { agenda, opening, questions, agentBy }.
// `opening` and `questions` hold Sarvam-phrased lines, or null/{} with
// agentBy "fallback" when there is no key, the cap is reached, or the call
// fails: the client then uses the reviewed bank lines (today's flow).
agentRouter.post("/agent/plan", async (req, res) => {
  try {
    const db = (await readDb()) || {};
    const profile = db.profile || {};
    const language = SUPPORTED_LANGS.includes(profile.language) ? profile.language : "en-IN";
    const history = Array.isArray(db.checkins) ? db.checkins : [];
    const now = new Date();
    const lastDone = history.map((c) => c.completedAt).filter(Boolean).sort().at(-1) || null;
    const pending = pendingForCheckin(remindersOf(profile), db.reminderLog || [], now, lastDone);
    const agenda = buildAgenda({ profile: { ...profile, language }, history, now, pending });
    const result = await planOpening({ profile, agenda, history });
    if (!result) {
      return res.json({ agenda, opening: null, questions: {}, agentBy: "fallback" });
    }
    return res.json({ agenda, opening: result.opening, questions: result.questions, agentBy: "sarvam" });
  } catch (err) {
    console.warn("[agent] plan failed, using fallback:", err.message);
    try {
      const db = (await readDb()) || {};
      const profile = db.profile || {};
      const history = Array.isArray(db.checkins) ? db.checkins : [];
      const now = new Date();
      const lastDone = history.map((c) => c.completedAt).filter(Boolean).sort().at(-1) || null;
      const pending = pendingForCheckin(remindersOf(profile), db.reminderLog || [], now, lastDone);
      return res.json({ agenda: buildAgenda({ profile, history, now, pending }), opening: null, questions: {}, agentBy: "fallback" });
    } catch {
      return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not build the agenda." } });
    }
  }
});

// POST /api/agent/turn { agendaId, agenda, transcript, englishTranscript?, history?, covered? }
// -> { kind, say?, line?, covers, next, done, showCall, flags, saveNow? }.
// Word-list checks (safety, urgent, scam, medical) run before the model;
// the guard runs after it. On model failure returns { fallback: true } and
// the client uses the planned question for the next item.
agentRouter.post("/agent/turn", async (req, res) => {
  const body = req.body || {};
  if (typeof body.transcript !== "string" || body.transcript.length > 2000) {
    return badRequest(res, "transcript must be a string of up to 2000 characters.");
  }
  const agenda = cleanAgenda(body.agenda);
  if (!agenda) return badRequest(res, "agenda must be a list of up to 12 agenda items.");
  if (body.covered !== undefined && !isIdList(body.covered)) return badRequest(res, "covered must be a list of agenda ids.");
  const history = Array.isArray(body.history) ? body.history.slice(-30) : [];
  for (const h of history) {
    if (!h || typeof h !== "object" || typeof h.transcript !== "string" || h.transcript.length > 2000) {
      return badRequest(res, "history must be a list of short turns.");
    }
  }
  try {
    const db = (await readDb()) || {};
    const profile = db.profile || {};
    const agendaItem = agenda.find((a) => a.id === body.agendaId) || null;
    const result = await turnReply({
      profile,
      agenda,
      agendaItem,
      transcript: body.transcript,
      englishTranscript: typeof body.englishTranscript === "string" ? body.englishTranscript : "",
      history: history.map((h) => ({
        agendaId: typeof h.agendaId === "string" ? h.agendaId : null,
        transcript: h.transcript,
        englishTranscript: typeof h.englishTranscript === "string" ? h.englishTranscript : "",
      })),
      covered: Array.isArray(body.covered) ? body.covered : [],
    });
    if (!result) return res.json({ fallback: true });
    return res.json(result);
  } catch (err) {
    console.warn("[agent] turn failed:", err.message);
    return res.json({ fallback: true });
  }
});
