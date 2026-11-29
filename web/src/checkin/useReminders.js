import { useCallback, useEffect, useRef, useState } from "react";
import { istClock, markDone, nextPrompt, remindersOf, snoozeOccurrence } from "../lib/reminders.js";
import { ackReminder, getDueReminders } from "../api.js";

// In-app reminders for the loved one (spec 1.17, P0 without push): every 30 s
// while the app is open, find the reminder that is due and not yet answered.
// The server decides what is due and keeps the log (GET /api/reminders/due, POST
// /api/reminders/:id/ack), so it survives a reload and shows in the family's alerts.
// When the server cannot be reached, the same rules run here against a per-day
// localStorage log, so a reminder is never lost.
// `paused` holds prompts back while a check-in is running.
const KEY = (date) => `orlo:reminders:${date}`;

function readLog(date) {
  try {
    return JSON.parse(localStorage.getItem(KEY(date)) || "{}") || {};
  } catch {
    return {};
  }
}

function writeLog(date, log) {
  try {
    localStorage.setItem(KEY(date), JSON.stringify(log));
  } catch {
    // Private mode: reminders still work for this session.
  }
}

export function useReminders(profile, paused) {
  const [prompt, setPrompt] = useState(null);
  const reminders = remindersOf(profile);
  const remindersRef = useRef(reminders);
  remindersRef.current = reminders;

  const ackRef = useRef(Promise.resolve());

  const check = useCallback(async () => {
    await ackRef.current;
    try {
      const { due } = await getDueReminders();
      const first = due && due[0];
      const next = first
        ? {
            key: first.key,
            date: first.date,
            time: first.time,
            snoozes: first.snoozes || 0,
            reminder:
              remindersRef.current.find((r) => r.id === first.reminderId) ||
              { id: first.reminderId, type: first.type, label: first.label, times: [first.time], ...(first.note ? { note: first.note } : {}) },
          }
        : null;
      setPrompt((cur) => (cur && next && cur.key === next.key ? cur : next));
      return;
    } catch {
      // Server unreachable: work it out here.
    }
    const clock = istClock(new Date());
    const found = nextPrompt(remindersRef.current, clock, readLog(clock.date), Date.now());
    setPrompt((cur) => (cur && found && cur.key === found.key ? cur : found));
  }, []);

  useEffect(() => {
    if (paused || !profile) {
      setPrompt(null);
      return undefined;
    }
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [paused, profile, check]);

  const promptRef = useRef(null);
  promptRef.current = prompt;
  const answer = useCallback((kind) => {
    const cur = promptRef.current;
    if (!cur) return;
    const clock = istClock(new Date());
    const log = readLog(clock.date);
    const localKey = `${cur.reminder.id}@${cur.time}`;
    const occ = { ...cur, key: localKey };
    writeLog(clock.date, kind === "done" ? markDone(log, occ, clock) : snoozeOccurrence(log, occ, Date.now()));
    ackRef.current = ackReminder(cur.reminder.id, {
      date: cur.date || clock.date,
      time: cur.time,
      status: kind === "done" ? "done" : "later",
    }).catch(() => {});
    setPrompt(null);
  }, []);
  return { prompt, done: () => answer("done"), later: () => answer("later") };
}
