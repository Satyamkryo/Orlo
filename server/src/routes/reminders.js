import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { remindersOf, dueNow, applyAck, pruneLog, istDate, addDays, occurrencesBetween } from "../lib/reminders.js";
import { generateForReminders } from "../lib/reminderQuestions.js";

export const remindersRouter = Router();

const bad = (res, message) => res.status(400).json({ error: { code: "BAD_REQUEST", message } });

// GET /api/reminders/due?since=<ISO>
// What the loved one's app should ask about right now: time passed, within 2 hours,
// not done, not snoozed. `since` drops anything scheduled before that moment.
remindersRouter.get("/reminders/due", async (req, res) => {
  try {
    let since = null;
    if (req.query.since !== undefined) {
      since = Date.parse(String(req.query.since));
      if (!Number.isFinite(since)) return bad(res, "since must be an ISO date-time.");
    }
    const db = (await readDb()) || {};
    const due = dueNow(remindersOf(db.profile), db.reminderLog || [], new Date(), { since });
    return res.json({ due });
  } catch (err) {
    console.warn("[reminders] due failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not read reminders." } });
  }
});

// GET /api/reminders/day?date=YYYY-MM-DD  (family's Day detail, "Reminders today")
// Every occurrence of that day with its status.
remindersRouter.get("/reminders/day", async (req, res) => {
  const date = String(req.query.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad(res, "date must be YYYY-MM-DD.");
  try {
    const db = (await readDb()) || {};
    const items = occurrencesBetween(remindersOf(db.profile), db.reminderLog || [], date, date, new Date()).map((o) => ({
      reminderId: o.reminderId, label: o.label, type: o.type, time: o.time, status: o.status, snoozes: o.snoozes,
    }));
    return res.json({ date, items });
  } catch (err) {
    console.warn("[reminders] day failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not read reminders." } });
  }
});

// POST /api/reminders/:id/ack { date, time, status: "done" | "later", via? }
remindersRouter.post("/reminders/:id/ack", async (req, res) => {
  const { date, time, status } = req.body || {};
  if (status !== "done" && status !== "later") return bad(res, "status must be done or later.");
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad(res, "date must be YYYY-MM-DD.");
  if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) return bad(res, "time must be HH:MM.");
  const via = ["voice", "notification"].includes(req.body.via) ? req.body.via : "tap";
  try {
    const now = new Date();
    const today = istDate(now);
    if (date !== today && date !== addDays(today, -1)) return bad(res, "date must be today or yesterday.");
    const db = (await readDb()) || {};
    const reminder = remindersOf(db.profile).find((r) => r.id === req.params.id);
    if (!reminder) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Reminder not found." } });
    if (!(reminder.times || []).includes(time)) return bad(res, "That reminder has no such time.");
    let entry = null;
    await updateDb((current) => {
      const log = pruneLog(applyAck(current.reminderLog || [], { reminderId: reminder.id, date, time, status, via }, now), now);
      entry = log.find((e) => e.reminderId === reminder.id && e.date === date && e.time === time) || null;
      return { ...current, reminderLog: log };
    });
    return res.json({ ok: true, status: (entry && entry.status) || "later", snoozes: (entry && entry.snoozes) || 0 });
  } catch (err) {
    console.warn("[reminders] ack failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not save the answer." } });
  }
});

// POST /api/reminders/:id/questions -> { reminder }
// Rebuilds that reminder's questions now (the family Settings "Refresh").
// One chat call at most; templates when no key is set or anything fails.
remindersRouter.post("/reminders/:id/questions", async (req, res) => {
  try {
    const db = (await readDb()) || {};
    const profile = db.profile || {};
    const reminder = (profile.reminders || []).find((r) => r.id === req.params.id);
    if (!reminder) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Reminder not found." } });
    }
    const made = await generateForReminders([reminder], { language: profile.language || "en-IN" });
    let updated = null;
    await updateDb((current) => {
      const list = (current.profile && current.profile.reminders) || [];
      const next = list.map((r) => {
        if (r.id !== reminder.id) return r;
        updated = { ...r, questions: made[r.id] || r.questions || [] };
        return updated;
      });
      return { ...current, profile: { ...current.profile, reminders: next } };
    });
    if (!updated) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Reminder not found." } });
    }
    return res.json({ reminder: updated });
  } catch (err) {
    console.warn("[reminders] questions failed:", err.message);
    return res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not make questions." } });
  }
});
