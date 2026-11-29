import { Router } from "express";
import { readDb } from "../lib/store.js";
import { buildSummaryView } from "../lib/patterns.js";

export const summaryRouter = Router();

summaryRouter.get("/summary", async (_req, res) => {
  try {
    const db = await readDb();
    const profile = (db && db.profile) || {};
    const checkins = (db && Array.isArray(db.checkins) && db.checkins) || [];
    const view = buildSummaryView({ profile, checkins, now: new Date(), reminderLog: (db && db.reminderLog) || [] });
    return res.json(view);
  } catch (err) {
    console.warn("[summary] failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not build summary." } });
  }
});
