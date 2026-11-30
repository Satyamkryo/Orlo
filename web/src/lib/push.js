// Background reminders on the loved one's phone (spec 1.17 R7): register the
// service worker, ask once for permission, and give the server the subscription
// plus the words for the notification in the loved one's language.
import { getPushKey, savePushSubscription } from "../api.js";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// "granted" | "denied" | "default" | "unsupported"
export function pushPermission() {
  return pushSupported() ? Notification.permission : "unsupported";
}

export function registerServiceWorker() {
  if (!pushSupported()) return;
  navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("[push] service worker:", err.message));
}

function keyBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function wordsFor(lines) {
  return { reminder: lines.ui_reminder, done: lines.ui_reminder_done, later: lines.ui_reminder_later, test: lines.ui_push_test };
}

const timeout = (ms, what) => new Promise((_, reject) => setTimeout(() => reject(new Error(`${what} timed out`)), ms));

async function subscribeOnce(lang, lines) {
  const { enabled, publicKey } = await getPushKey();
  if (!enabled || !publicKey) return false;
  const reg = await Promise.race([navigator.serviceWorker.ready, timeout(10000, "service worker")]);
  let sub = await reg.pushManager.getSubscription();
  // Chrome's very first subscribe on a new profile can stall while it registers
  // with its push service; a second try goes through. So: short tries, a few times.
  for (let attempt = 0; !sub && attempt < 4; attempt++) {
    try {
      sub = await Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }), timeout(6000, "push subscribe")]);
    } catch (err) {
      if (attempt === 3) throw err;
      sub = await reg.pushManager.getSubscription();
    }
  }
  await savePushSubscription({ subscription: sub.toJSON(), lang, text: wordsFor(lines) });
  return true;
}

// One subscription at a time, so two callers never race each other.
let inflight = null;
function subscribe(lang, lines) {
  if (!inflight) {
    inflight = subscribeOnce(lang, lines).finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

// Called from a tap: asks for permission, then subscribes. Returns the new permission.
export async function enablePush(lang, lines) {
  if (!pushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission;
  try {
    await subscribe(lang, lines);
  } catch (err) {
    console.warn("[push] subscribe failed:", err.message);
  }
  return permission;
}

// On every app open: if already allowed, refresh the subscription and its words
// (the language may have changed, or the demo data was reset).
export async function refreshPush(lang, lines) {
  if (pushPermission() !== "granted") return;
  try {
    await subscribe(lang, lines);
  } catch (err) {
    console.warn("[push] refresh failed:", err.message);
  }
}

// When a reminder is answered in the app, take its notification away too.
export async function closeReminderNotification(tag) {
  if (!pushSupported() || !tag) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const open = reg ? await reg.getNotifications({ tag }) : [];
    open.forEach((n) => n.close());
  } catch {
    // Nothing to close.
  }
}
