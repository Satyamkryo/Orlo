import { Router } from "express";
import { randomInt } from "node:crypto";
import { readDb, updateDb } from "../lib/store.js";
import { extractTurns, TAKEN_VALUES } from "../lib/extract.js";
import { buildSummary } from "../lib/summary.js";
import { kolkataDateString } from "../lib/patterns.js";
import { extractWithLlm } from "../lib/sarvam.js";
import { parseLlmRecord } from "../lib/llmRecord.js";
import { SUPPORTED_LANGS } from "./profile.js";

export const checkinsRouter = Router();

// Runs after the check-in is saved. Any failure leaves the word-list record.
// Logs never include what the parent said.
async function improveWithLlm(id, turns, profile, rulesRecord) {
  try {
    const text = await extractWithLlm(turns, profile);
    const record = parseLlmRecord(text, { turns, rulesRecord });
    if (!record) {
      console.warn("[llm] invalid output, keeping word-list record");
      return;
    }
    const summary = buildSummary(record, profile);
    await updateDb((current) => {
      const all = (current && Array.isArray(current.checkins) && current.checkins) || [];
      if (!all.some((c) => c.id === id)) return current;
      return {
        ...current,
        checkins: all.map((c) => (c.id === id ? { ...c, record, summary, extractedBy: "llm" } : c)),
      };
    });
    console.log("[llm] improved", id);
  } catch (err) {
    console.warn("[llm] skipped, keeping word-list record:", err?.code || "error");
  }
}

function sortedNewest(checkins) {
  return [...checkins].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const INPUT_METHODS = ["voice", "typed", "button"];

function validateTurn(t, i) {
  if (!t || typeof t !== "object") return `turns[${i}] must be an object.`;
  if (typeof t.questionId !== "string" || !t.questionId.trim()) {
    return `turns[${i}].questionId must be a non-empty string.`;
  }
  if (typeof t.transcript !== "string") return `turns[${i}].transcript must be a string.`;
  if (t.englishTranscript !== undefined && typeof t.englishTranscript !== "string") {
    return `turns[${i}].englishTranscript must be a string.`;
  }
  if (t.inputMethod !== undefined && !INPUT_METHODS.includes(t.inputMethod)) {
    return `turns[${i}].inputMethod must be voice, typed or button.`;
  }
  if (t.taken !== undefined && !TAKEN_VALUES.includes(t.taken)) {
    return `turns[${i}].taken must be yes, no or unclear.`;
  }
  return null;
}

// The server runs extract + summary, assigns id and date.
checkinsRouter.post("/checkins", async (req, res) => {
  const body = req.body || {};
  if (typeof body.startedAt !== "string" || !body.startedAt.trim()) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "startedAt is required." } });
  }
  if (typeof body.completedAt !== "string" || !body.completedAt.trim()) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "completedAt is required." } });
  }
  if (!SUPPORTED_LANGS.includes(body.language)) {
    return res.status(400).json({
      error: { code: "BAD_REQUEST", message: `language must be one of: ${SUPPORTED_LANGS.join(", ")}.` },
    });
  }
  if (!Array.isArray(body.turns) || body.turns.length === 0) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "turns must be a non-empty array." } });
  }
  for (let i = 0; i < body.turns.length; i++) {
    const err = validateTurn(body.turns[i], i);
    if (err) return res.status(400).json({ error: { code: "BAD_REQUEST", message: err } });
  }
  try {
    const db = await readDb();
    const profile = (db && db.profile) || {};
    const completed = new Date(body.completedAt);
    const date = Number.isNaN(completed.getTime())
      ? kolkataDateString(new Date())
      : kolkataDateString(completed);
    const record = extractTurns(body.turns, profile);
    const summary = buildSummary(record, profile);

    let checkin = null;
    await updateDb((current) => {
      const all = (current && Array.isArray(current.checkins) && current.checkins) || [];
      const ids = new Set(all.map((c) => c.id));
      let id;
      do {
        id = `c_${date.replaceAll("-", "")}_${randomInt(0, 0xffff).toString(16).padStart(4, "0")}`;
      } while (ids.has(id));
      checkin = {
        id,
        date,
        startedAt: body.startedAt,
        completedAt: body.completedAt,
        language: body.language,
        speechProvider: typeof body.speechProvider === "string" ? body.speechProvider : "browser",
        isDemo: false,
        turns: body.turns,
        record,
        summary,
        extractedBy: "rules",
      };
      return { ...current, checkins: [...all, checkin] };
    });
    console.log("[checkins] saved", checkin.id);
    // Not awaited: the response never waits on the LLM.
    void improveWithLlm(checkin.id, body.turns, profile, record);
    return res.status(201).json({ checkin });
  } catch (err) {
    console.warn("[checkins] save failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not save check-in." } });
  }
});

checkinsRouter.get("/checkins", async (req, res) => {
  try {
    const db = await readDb();
    const all = db && Array.isArray(db.checkins) ? db.checkins : [];
    let limit = 30;
    if (req.query.limit !== undefined) {
      limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return res
          .status(400)
          .json({ error: { code: "BAD_REQUEST", message: "limit must be an integer 1-100." } });
      }
    }
    return res.json({ checkins: sortedNewest(all).slice(0, limit) });
  } catch (err) {
    console.warn("[checkins] list failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not read check-ins." } });
  }
});

checkinsRouter.get("/checkins/:id", async (req, res) => {
  try {
    const db = await readDb();
    const all = db && Array.isArray(db.checkins) ? db.checkins : [];
    const found = all.find((c) => c.id === req.params.id);
    if (!found) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Check-in not found." } });
    }
    return res.json({ checkin: found });
  } catch (err) {
    console.warn("[checkins] get failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not read check-in." } });
  }
});
