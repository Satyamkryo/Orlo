import { useCallback, useEffect, useRef, useState } from "react";
import { remindersOf } from "../lib/reminders.js";
import { ackReminder, getDueReminders } from "../api.js";
import { closeReminderNotification } from "../lib/push.js";

// In-app reminders for the loved one (spec 1.17, 2.22): every 30 s while the app
// is open and visible, ask the server what is due. The server decides what is due,
// late or missed and keeps the log (GET /api/reminders/due, POST /api/reminders/:id/ack),
// so it survives a reload and shows in the family's dashboard and alerts.
// `paused` holds prompts back while a check-in is running. If the server cannot be
// reached nothing is prompted; the next poll tries again.
const POLL_MS = 30000;

export function useReminders(profile, paused) {
  const [prompt, setPrompt] = useState(null);
  const remindersRef = useRef([]);
  remindersRef.current = remindersOf(profile);
  const ackRef = useRef(Promise.resolve());

  const check = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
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
    } catch {
      // Keep whatever is showing; try again at the next poll.
    }
  }, []);

  useEffect(() => {
    if (paused || !profile) {
      setPrompt(null);
      return undefined;
    }
    check();
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [paused, profile, check]);

  const promptRef = useRef(null);
  promptRef.current = prompt;
  const answer = useCallback((status, via) => {
    const cur = promptRef.current;
    if (!cur) return;
    setPrompt(null);
    closeReminderNotification(cur.key);
    ackRef.current = ackReminder(cur.reminder.id, { date: cur.date, time: cur.time, status, via: via === "voice" ? "voice" : "tap" }).catch(() => {});
  }, []);
  return { prompt, done: (via) => answer("done", via), later: (via) => answer("later", via) };
}
