import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { config } from "../config.js";
import { canCall } from "../lib/usage.js";
import { chat, WEEKLY_MODEL } from "../lib/sarvam.js";
import {
  buildWeeklyInput,
  fallbackNote,
  validateNote,
  weeklyPrompt,
} from "../lib/weekly.js";

export const weeklyRouter = Router();

// Last-resort note: always two plain safe sentences from the same numbers.
function simplestNote(input) {
  const name = (input && input.name) || "Maa";
  const days = (input && input.checkinDays) || 0;
  return `Orlo talked with ${name} on ${days} day${days === 1 ? "" : "s"} this week. A steady week overall.`;
}

// GET /api/weekly[?refresh=1] -> { week, note, by: "sarvam"|"rules", cached, at }
// Written once per ISO week (Asia/Kolkata) about the 7 days before it was
// written, then served from the cache all week. The dashboard has no refresh
// button; ?refresh=1 rebuilds it (used by tests). Sarvam writes the
// note when a key is set (spec 1.18: sarvam-105b, reasoning low); otherwise a
// rule-based note from the same numbers. Input never holds raw transcripts.
weeklyRouter.get("/weekly", async (req, res) => {
  try {
    const db = (await readDb()) || {};
    const profile = db.profile || {};
    const checkins = Array.isArray(db.checkins) ? db.checkins : [];
    const reminderLog = db.reminderLog || [];
    const input = buildWeeklyInput({ profile, checkins, reminderLog, now: new Date() });
    // No talks in the last 7 days: nothing to write about, so no note (the
    // dashboard hides the card). Never invent a week that did not happen.
    if (!input.checkinDays) {
      return res.json({ week: input.week, note: null, by: null, cached: false, at: null });
    }
    const cached = (db.weeklyNotes || {})[input.week];
    if (cached && req.query.refresh !== "1") {
      return res.json({ week: input.week, note: cached.text, by: cached.by, cached: true, at: cached.at });
    }
    let text = null;
    let by = "rules";
    if (config.sarvamApiKey && (await canCall(config.dailyCallLimit))) {
      try {
        const out = await chat(weeklyPrompt(input), {
          model: WEEKLY_MODEL,
          reasoningEffort: "low",
          temperature: 0.3,
          // sarvam-105b thinks before it writes; 800 tokens ran out mid-thought
          // and returned no text, so give the note room.
          maxTokens: 4000,
          timeoutMs: 30000,
        });
        const clean = validateNote(out.text, input);
        if (clean) {
          text = clean;
          by = "sarvam";
        } else {
          console.warn("[weekly] sarvam note failed validation, using rules");
        }
      } catch (err) {
        console.warn("[weekly] sarvam skipped, using rules:", err?.code || "error");
      }
    }
    if (!text) {
      text = validateNote(fallbackNote(input), input) || simplestNote(input);
    }
    const at = new Date().toISOString();
    await updateDb((current) => ({
      ...current,
      weeklyNotes: { ...(current.weeklyNotes || {}), [input.week]: { text, by, at } },
    }));
    return res.json({ week: input.week, note: text, by, cached: false, at });
  } catch (err) {
    console.warn("[weekly] failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not build the weekly note." } });
  }
});
