import { Router } from "express";
import { readDb } from "../lib/store.js";
import { config } from "../config.js";
import { canCall } from "../lib/usage.js";
import { decide } from "../lib/sarvam.js";
import { remindersOf, pendingForCheckin } from "../lib/reminders.js";
import { buildPlan, eligible, prismPickRequest, parsePrismPicks, roundTwoPlan, MAX_FOLLOWUPS } from "../lib/planner.js";

export const planRouter = Router();

// The plan call must never hold up a check-in: the client gives up after 1.5 s and
// uses the built-in plan, so Prism gets a little less than that.
const PRISM_BUDGET_MS = 1300;

// GET /api/plan -> { plan: ["ask_med:m1", "ask_meal", ...], source: "prism" | "rules" }
// Questions come only from the bank. With a key, Prism picks among the eligible
// follow-ups; any failure or timeout uses the word-free scorer instead.
planRouter.get("/plan", async (_req, res) => {
  try {
    const db = (await readDb()) || {};
    const profile = db.profile || {};
    const history = Array.isArray(db.checkins) ? db.checkins : [];
    const now = new Date();
    const lastDone = history.map((c) => c.completedAt).filter(Boolean).sort().at(-1) || null;
    const pending = pendingForCheckin(remindersOf(profile), db.reminderLog || [], now, lastDone);
    let picks = null;
    if (config.sarvamApiKey && (await canCall(config.dailyCallLimit))) {
      const request = prismPickRequest({ profile, history, now });
      if (request) {
        try {
          const answers = await decide(request.state, request.questions, { timeoutMs: PRISM_BUDGET_MS });
          const ids = eligible(profile, history, now).map((q) => q.id);
          const chosen = parsePrismPicks(answers, ids, MAX_FOLLOWUPS);
          if (chosen.length > 0) picks = chosen;
        } catch (err) {
          console.warn("[plan] prism skipped, using the scorer:", err?.code || "error");
        }
      }
    }
    const plan = buildPlan({ profile, history, now, pending, picks });
    return res.json({ plan, source: picks ? "prism" : "rules" });
  } catch (err) {
    console.warn("[plan] failed, using the built-in plan:", err.message);
    return res.json({ plan: roundTwoPlan({}), source: "rules" });
  }
});
