// Background reminders (spec 1.17 R7, 2.22). Pure: no network, no files.
//
// Every 30 s the server works out which due reminders still need to ring the
// loved one's phone. Each occurrence rings once, and once more after each
// "Later" (the snooze count is part of the ring key).

import { MAX_SNOOZES } from "./reminders.js";

// Push services the server will send to. Anything else is refused, so a
// subscription can never make the server call an arbitrary address.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
  /(^|\.)push\.apple\.com$/,
];

const B64URL = /^[A-Za-z0-9_-]+=*$/;

// The phone's role: "lovedOne" reminder rings or "family" alert rings.
// Anything missing or unknown is the loved one's phone, so phones subscribed
// before roles existed keep ringing for reminders.
export function cleanRole(v) {
  return v === "family" ? "family" : "lovedOne";
}

// Returns a clean { endpoint, keys: { p256dh, auth } } or null.
export function cleanSubscription(sub) {
  if (!sub || typeof sub !== "object") return null;
  const { endpoint, keys } = sub;
  if (typeof endpoint !== "string" || endpoint.length > 1000) return null;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !PUSH_HOSTS.some((re) => re.test(url.hostname))) return null;
  if (!keys || typeof keys !== "object") return null;
  const { p256dh, auth } = keys;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (p256dh.length > 200 || auth.length > 100 || !B64URL.test(p256dh) || !B64URL.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

// The words the loved one's app sends with its subscription, in their language
// (from web/src/i18n). Kept short and plain; never required.
export function cleanText(text) {
  const pick = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const t = text && typeof text === "object" ? text : {};
  return {
    reminder: pick(t.reminder, 200) || "{parent}, it's time for your {label}.",
    done: pick(t.done, 40) || "Done",
    later: pick(t.later, 40) || "Later",
    test: pick(t.test, 200) || "Orlo will ring like this when a reminder is due.",
  };
}

export const ringKey = (due) => `${due.key}#${due.snoozes || 0}`;

// The due occurrences that haven't rung yet. `sent` is a list of ring keys.
export function toRing(due, sent) {
  const done = new Set(sent || []);
  return (due || []).filter((d) => !done.has(ringKey(d)));
}

const fillIn = (template, vars) => template.replace(/\{(\w+)\}/g, (_m, k) => (vars[k] != null ? String(vars[k]) : ""));

// What the service worker shows. `parent` is the call name ("Maa").
export function buildPayload(due, text, parent) {
  const t = cleanText(text);
  const body = fillIn(t.reminder, { parent: parent || "", label: due.label || "" })
    .replace(/^\s*,\s*/, "")
    .trim();
  return {
    title: "Orlo",
    body: due.note ? `${body} ${due.note}` : body,
    tag: due.key,
    reminderId: due.reminderId,
    date: due.date,
    time: due.time,
    canSnooze: (due.snoozes || 0) < MAX_SNOOZES,
    done: t.done,
    later: t.later,
    url: "/parent",
  };
}

// Keeps the sent list small: only today's and yesterday's ring keys.
export function pruneSent(sent, today, yesterday) {
  return (sent || []).filter((k) => {
    const date = String(k).split("@")[1];
    return date === today || date === yesterday;
  });
}
