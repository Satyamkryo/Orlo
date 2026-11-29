import { useCallback, useEffect, useRef, useState } from "react";
import { istClock, markDone, nextPrompt, remindersOf, snoozeOccurrence } from "../lib/reminders.js";

// In-app reminders for the loved one (spec 1.17, P0 without push): every 30 s
// while the app is open, find the reminder that is due and not yet answered.
// Done and Later are kept per day in localStorage (there is no server log yet).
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

  const check = useCallback(() => {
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
    writeLog(clock.date, kind === "done" ? markDone(log, cur, clock) : snoozeOccurrence(log, cur, Date.now()));
    setPrompt(null);
  }, []);
  return { prompt, done: () => answer("done"), later: () => answer("later") };
}
