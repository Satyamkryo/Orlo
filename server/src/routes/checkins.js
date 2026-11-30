import { Router } from "express";
import { randomInt } from "node:crypto";
import { readDb, updateDb } from "../lib/store.js";
import { extractTurns, TAKEN_VALUES } from "../lib/extract.js";
import { buildSummary } from "../lib/summary.js";
import { kolkataDateString } from "../lib/patterns.js";
import { decide } from "../lib/sarvam.js";
import { rulesSignals, prismQuestions, prismState, mergePrism, applyRecordPatch } from "../lib/signals.js";
import { computeFeatures } from "../lib/speechFeatures.js";
import { isKnownPlanEntry } from "../lib/questionBank.js";
import { remindersOf, settleFromCheckin, pruneLog } from "../lib/reminders.js";
import { notifyFamilyForCheckin } from "../lib/push.js";
import { classifyYesNo } from "../lib/extract.js";
import { SUPPORTED_LANGS } from "./profile.js";

export const checkinsRouter = Router();

// Runs after the check-in is saved (spec 2.18). One Prism call labels the whole
// check-in; any failure leaves the word-list signals in place. The model only
// labels: whether to alert anyone is decided in patterns.js. Logs carry ids only,
// never what was said or any mood or emotion value.
async function improveWithPrism(id, turns, profile, rulesRecord, rulesSig, language) {
  try {
    const answers = await decide(
      prismState(turns, { language, situations: profile.situations }),
      prismQuestions()
    );
    const merged = mergePrism(rulesSig, answers);
    if (!merged) {
      console.warn("[prism] nothing usable, keeping word-list signals");
      return;
    }
    const record = applyRecordPatch(rulesRecord, merged.patch);
    const summary = buildSummary(record, profile);
    await updateDb((current) => {
      const all = (current && Array.isArray(current.checkins) && current.checkins) || [];
      if (!all.some((c) => c.id === id)) return current;
      return {
        ...current,
        checkins: all.map((c) =>
          c.id === id ? { ...c, record, summary, signals: merged.signals, signalsBy: "prism", extractedBy: "prism" } : c
        ),
      };
    });
    console.log("[prism] labelled", id);
    // A Prism label can add a safety flag the word lists missed: ring the family.
    void notifyFamilyForCheckin(id).catch(() => {});
  } catch (err) {
    console.warn("[prism] skipped, keeping word-list signals:", err?.code || "error");
  }
}

// A "yes" to "Did you manage this today: X?", or a confirmed medicine, settles that
// reminder's missed occurrences of the last 2 days as done late (via the check-in).
async function settleReminders(turns, now) {
  try {
    const db = (await readDb()) || {};
    const reminders = remindersOf(db.profile);
    const answers = [];
    for (const t of turns) {
      if (t.questionId === "ask_rem_done" && t.reminderId) {
        let said = classifyYesNo(t.transcript);
        if (said === "unclear") said = classifyYesNo(t.englishTranscript);
        if (said === "yes") answers.push({ reminderId: t.reminderId });
      } else if (t.questionId === "ask_med" && t.taken === "yes" && t.medicineId) {
        const r = reminders.find((x) => x.medicineId === t.medicineId);
        if (r) answers.push({ reminderId: r.id });
      }
    }
    if (answers.length === 0) return;
    await updateDb((cur) => ({
      ...cur,
      reminderLog: pruneLog(settleFromCheckin(remindersOf(cur.profile), cur.reminderLog || [], answers, now), now),
    }));
  } catch (err) {
    console.warn("[reminders] settle skipped:", err.message);
  }
}

function sortedNewest(checkins) {
  return [...checkins].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const INPUT_METHODS = ["voice", "typed", "button"];
// Timing sent by the client (spec 2.18). Missing means not measured (null), never 0.
const TIMING_FIELDS = ["speechSeconds", "latencySeconds", "pauses", "silences"];

function cleanTurns(turns) {
  return turns.map((t) => {
    const out = { ...t };
    for (const key of TIMING_FIELDS) out[key] = typeof t[key] === "number" ? t[key] : null;
    return out;
  });
}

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
  if (t.reminderId !== undefined && (typeof t.reminderId !== "string" || t.reminderId.length > 60)) {
    return `turns[${i}].reminderId must be a short string.`;
  }
  for (const key of TIMING_FIELDS) {
    const v = t[key];
    if (v !== undefined && v !== null && !(typeof v === "number" && Number.isFinite(v) && v >= 0)) {
      return `turns[${i}].${key} must be a number of 0 or more, or null.`;
    }
  }
  return null;
}

// Shared by POST and PUT. Returns an error message, or null when the body is fine.
function validateBody(body) {
  if (typeof body.startedAt !== "string" || !body.startedAt.trim()) return "startedAt is required.";
  if (typeof body.completedAt !== "string" || !body.completedAt.trim()) return "completedAt is required.";
  if (!SUPPORTED_LANGS.includes(body.language)) {
    return `language must be one of: ${SUPPORTED_LANGS.join(", ")}.`;
  }
  if (body.plan !== undefined) {
    const ok = Array.isArray(body.plan) && body.plan.length <= 12 && body.plan.every((p) => typeof p === "string" && p.length <= 60 && isKnownPlanEntry(p));
    if (!ok) return "plan must be a list of up to 12 known question ids.";
  }
  // Agent conversation extras (spec 2.23). The server re-checks everything;
  // unknown or missing fields keep the no-key shape.
  if (body.agenda !== undefined) {
    const ok = Array.isArray(body.agenda) && body.agenda.length <= 12 && body.agenda.every(
      (a) => a && typeof a === "object" && typeof a.id === "string" && a.id.length <= 80 && typeof a.kind === "string" && typeof a.topic === "string"
    );
    if (!ok) return "agenda must be a list of up to 12 agenda items.";
  }
  if (body.covered !== undefined) {
    const ok = Array.isArray(body.covered) && body.covered.length <= 12 && body.covered.every((id) => typeof id === "string" && id.length <= 80);
    if (!ok) return "covered must be a list of up to 12 agenda ids.";
  }
  if (body.agentBy !== undefined && body.agentBy !== "sarvam" && body.agentBy !== "fallback") {
    return 'agentBy must be "sarvam" or "fallback".';
  }
  for (const key of ["askedQuestions", "requests"]) {
    if (body[key] !== undefined) {
      const ok = Array.isArray(body[key]) && body[key].length <= 20 && body[key].every(
        (q) => q && typeof q === "object" && typeof q.text === "string" && q.text.length <= 500 &&
          (q.english === undefined || (typeof q.english === "string" && q.english.length <= 500))
      );
      if (!ok) return `${key} must be a list of up to 20 short { text, english } entries.`;
    }
  }
  if (body.flags !== undefined) {
    if (!body.flags || typeof body.flags !== "object" || (body.flags.scam !== undefined && typeof body.flags.scam !== "boolean")) {
      return "flags must be an object like { scam: true }.";
    }
  }
  if (!Array.isArray(body.turns) || body.turns.length === 0) return "turns must be a non-empty array.";
  for (let i = 0; i < body.turns.length; i++) {
    const err = validateTurn(body.turns[i], i);
    if (err) return err;
  }
  return null;
}

function badRequest(res, message) {
  return res.status(400).json({ error: { code: "BAD_REQUEST", message } });
}

// "Today" and the record come from the server, never from the client.
function buildFields(body, profile) {
  const completed = new Date(body.completedAt);
  const date = Number.isNaN(completed.getTime())
    ? kolkataDateString(new Date())
    : kolkataDateString(completed);
  const turns = cleanTurns(body.turns);
  const record = extractTurns(turns, profile);
  // Agent extras the client collected (spec 2.23). The word-list record stays
  // the source of truth: client entries are merged in, keyed by text, and a
  // scam flag from either side sticks.
  mergeAgentExtras(record, body);
  const summary = buildSummary(record, profile);
  const features = computeFeatures(turns, { language: body.language });
  const signals = rulesSignals(turns, features, { language: body.language });
  const agenda = Array.isArray(body.agenda) ? body.agenda : [];
  const covered = Array.isArray(body.covered) ? body.covered.filter((id) => agenda.some((a) => a.id === id)) : [];
  const agentBy = body.agentBy === "sarvam" ? "sarvam" : "fallback";
  return { date, turns, record, summary, features, signals, agenda, covered, agentBy };
}

function mergeAgentExtras(record, body) {
  for (const key of ["askedQuestions", "requests"]) {
    if (!Array.isArray(body[key])) continue;
    const seen = new Set((record[key] || []).map((q) => q.text));
    for (const q of body[key]) {
      if (!seen.has(q.text)) {
        seen.add(q.text);
        record[key].push({ text: q.text, english: q.english || "" });
      }
    }
  }
  if (body.flags && body.flags.scam === true) {
    record.flags = { ...record.flags, scam: true };
  }
}

// The server runs extract + summary, assigns id and date. `partial: true`
// saves a check-in that is still in progress (an urgent answer is saved at
// once, before the parent finishes); PUT /checkins/:id completes it.
checkinsRouter.post("/checkins", async (req, res) => {
  const body = req.body || {};
  const invalid = validateBody(body);
  if (invalid) return badRequest(res, invalid);
  try {
    const db = await readDb();
    const profile = (db && db.profile) || {};
    const { date, turns, record, summary, features, signals, agenda, covered, agentBy } = buildFields(body, profile);
    const partial = body.partial === true;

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
        ...(partial ? { partial: true } : {}),
        ...(body.plan ? { plan: body.plan } : {}),
        agenda,
        covered,
        agentBy,
        turns,
        record,
        summary,
        features,
        signals,
        signalsBy: "rules",
        extractedBy: "rules",
      };
      return { ...current, checkins: [...all, checkin] };
    });
    console.log("[checkins] saved", checkin.id, partial ? "(partial)" : "");
    // Not awaited: the response never waits on Prism. A partial check-in
    // waits for its final save, so it costs no Sarvam call.
    if (!partial) {
      await settleReminders(turns, new Date());
      // Family alerts ring at once (spec 2.24); Prism may add more after.
      void notifyFamilyForCheckin(checkin.id).catch(() => {});
      void improveWithPrism(checkin.id, turns, profile, record, signals, body.language);
    }
    return res.status(201).json({ checkin });
  } catch (err) {
    console.warn("[checkins] save failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not save check-in." } });
  }
});

// Replaces the answers of an existing check-in (same id, date and startedAt),
// so continuing after an urgent save updates one check-in instead of adding a
// second. Re-runs extract + summary. Send `partial: true` to keep it partial.
checkinsRouter.put("/checkins/:id", async (req, res) => {
  const body = req.body || {};
  const invalid = validateBody(body);
  if (invalid) return badRequest(res, invalid);
  try {
    const db = await readDb();
    const profile = (db && db.profile) || {};
    const existing = ((db && db.checkins) || []).find((c) => c.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Check-in not found." } });
    }
    if (existing.isDemo) return badRequest(res, "Demo check-ins cannot be changed.");
    const { turns, record, summary, features, signals, agenda, covered, agentBy } = buildFields(body, profile);
    const partial = body.partial === true;

    let checkin = null;
    await updateDb((current) => {
      const all = (current && Array.isArray(current.checkins) && current.checkins) || [];
      return {
        ...current,
        checkins: all.map((c) => {
          if (c.id !== existing.id) return c;
          const { partial: _was, ...rest } = c;
          checkin = {
            ...rest,
            completedAt: body.completedAt,
            language: body.language,
            speechProvider:
              typeof body.speechProvider === "string" ? body.speechProvider : c.speechProvider,
            ...(partial ? { partial: true } : {}),
            ...(body.plan ? { plan: body.plan } : {}),
            agenda,
            covered,
            agentBy,
            turns,
            record,
            summary,
            features,
            signals,
            signalsBy: "rules",
            extractedBy: "rules",
          };
          return checkin;
        }),
      };
    });
    if (!checkin) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Check-in not found." } });
    }
    console.log("[checkins] updated", checkin.id, partial ? "(partial)" : "");
    if (!partial) {
      await settleReminders(turns, new Date());
      // Family alerts ring at once (spec 2.24); Prism may add more after.
      void notifyFamilyForCheckin(checkin.id).catch(() => {});
      void improveWithPrism(checkin.id, turns, profile, record, signals, body.language);
    }
    return res.json({ checkin });
  } catch (err) {
    console.warn("[checkins] update failed:", err.message);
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
