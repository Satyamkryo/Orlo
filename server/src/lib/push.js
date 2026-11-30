// Background reminders over Web Push (spec 1.17 R7). The only file that sends push.
//
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY from env when set. Otherwise a key
// pair is made once and kept in $DATA_DIR/vapid.json (never in the repo), so
// background reminders work from a fresh `docker compose up` with no .env.
// Push is optional: if anything here fails, the in-app reminder still works.
import fs from "node:fs";
import path from "node:path";
import webpush from "web-push";
import { readDb, updateDb } from "./store.js";
import { dueNow, remindersOf, istDate, addDays } from "./reminders.js";
import { buildPayload, cleanText, pruneSent, ringKey, toRing } from "./pushPlan.js";

const TICK_MS = 30000;
let vapid = null;

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function loadVapid() {
  if (vapid) return vapid;
  const subject = process.env.VAPID_SUBJECT || "mailto:orlo@example.invalid";
  const envPublic = process.env.VAPID_PUBLIC_KEY || "";
  const envPrivate = process.env.VAPID_PRIVATE_KEY || "";
  let keys = envPublic && envPrivate ? { publicKey: envPublic, privateKey: envPrivate, source: "env" } : null;
  if (!keys) {
    const file = path.join(dataDir(), "vapid.json");
    try {
      const saved = JSON.parse(fs.readFileSync(file, "utf8"));
      if (saved.publicKey && saved.privateKey) keys = { ...saved, source: "generated" };
    } catch {
      // Not made yet.
    }
    if (!keys) {
      const made = webpush.generateVAPIDKeys();
      fs.mkdirSync(dataDir(), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(made), { encoding: "utf8", mode: 0o600 });
      keys = { ...made, source: "generated" };
      console.log("[push] made a VAPID key pair in the data folder");
    }
  }
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  vapid = keys;
  return vapid;
}

// { enabled, publicKey } for the loved one's app. Never the private key.
export function pushInfo() {
  try {
    return { enabled: true, publicKey: loadVapid().publicKey };
  } catch (err) {
    console.warn("[push] keys unavailable:", err.message);
    return { enabled: false, publicKey: null };
  }
}

async function sendWebPush(sub, payload) {
  loadVapid();
  await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload), {
    TTL: 2 * 60 * 60,
    urgency: "high",
    topic: String(payload.tag || "orlo").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "orlo",
  });
}

// Sends one payload to every saved phone. Gone subscriptions (404/410) are dropped.
async function sendAll(subs, payloadFor, send) {
  const gone = new Set();
  let sent = 0;
  for (const sub of subs) {
    try {
      await send(sub, payloadFor(sub));
      sent++;
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) gone.add(sub.endpoint);
      else console.warn("[push] send failed:", code || err.message);
    }
  }
  return { sent, gone };
}

// One pass: ring every due reminder that hasn't rung yet. Returns what it did.
export async function pushTick({ now = new Date(), send = sendWebPush } = {}) {
  const db = (await readDb()) || {};
  const subs = db.pushSubscriptions || [];
  if (!subs.length || !db.profile) return { rang: 0, sent: 0 };
  const ring = toRing(dueNow(remindersOf(db.profile), db.reminderLog || [], now), db.pushSent);
  if (!ring.length) return { rang: 0, sent: 0 };
  const parent = db.profile.parentCallName || "";
  let sent = 0;
  const gone = new Set();
  for (const due of ring) {
    const r = await sendAll(subs, (sub) => buildPayload(due, sub.text, parent), send);
    sent += r.sent;
    r.gone.forEach((e) => gone.add(e));
  }
  const today = istDate(now);
  const yesterday = addDays(today, -1);
  await updateDb((cur) => ({
    ...cur,
    pushSent: pruneSent([...(cur.pushSent || []), ...ring.map(ringKey)], today, yesterday),
    pushSubscriptions: (cur.pushSubscriptions || []).filter((s) => !gone.has(s.endpoint)),
  }));
  return { rang: ring.length, sent };
}

// A test ring for the family's Settings ("Ring their phone now").
export async function pushTest({ send = sendWebPush } = {}) {
  const db = (await readDb()) || {};
  const subs = db.pushSubscriptions || [];
  const parent = (db.profile && db.profile.parentCallName) || "";
  const due = { key: "test", reminderId: "test", date: "", time: "", label: "", snoozes: 3 };
  const r = await sendAll(
    subs,
    (sub) => ({ ...buildPayload(due, sub.text, parent), body: cleanText(sub.text).test, test: true }),
    send
  );
  if (r.gone.size) {
    await updateDb((cur) => ({ ...cur, pushSubscriptions: (cur.pushSubscriptions || []).filter((s) => !r.gone.has(s.endpoint)) }));
  }
  return { devices: subs.length, sent: r.sent };
}

export function startPushLoop() {
  const tick = () => pushTick().catch((err) => console.warn("[push] tick failed:", err.message));
  setTimeout(tick, 5000).unref();
  setInterval(tick, TICK_MS).unref();
}
