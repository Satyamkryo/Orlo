// Background reminders + family alerts over Web Push (spec 1.17 R7, 2.24).
// The only file that sends push.
//
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY from env when set. Otherwise a key
// pair is made once and kept in $DATA_DIR/vapid.json (never in the repo), so
// background push works from a fresh `docker compose up` with no .env.
// Push is optional: if anything here fails, the in-app reminders still work.
//
// Two audiences, split by subscription role: "lovedOne" phones ring for due
// reminders; "family" phones ring for instant alerts (urgent, safety, scam,
// missed medicine), the daily update and the weekly note. Phones subscribed
// before roles existed count as the loved one's phone.
import fs from "node:fs";
import path from "node:path";
import webpush from "web-push";
import { readDb, updateDb } from "./store.js";
import { dueNow, remindersOf, istDate, addDays } from "./reminders.js";
import { buildPayload, cleanText, pruneSent, ringKey, toRing } from "./pushPlan.js";
import {
  familySubs,
  lovedOneSubs,
  migrateSubscriptions,
  instantFamilyAlerts,
  missedMedicineAlerts,
  dailyUpdateText,
  dailyKey,
  weeklyKey,
  shouldSendDaily,
  shouldSendWeekly,
  weeklyNoteText,
  weeklyPushText,
  familyPayload,
  pruneFamilySent,
} from "./familyNotify.js";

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

// { enabled, publicKey } for the apps. Never the private key.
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

// One pass: ring every due reminder that hasn't rung yet (loved one's phones),
// then every unsent family alert (family phones). Returns what it did.
export async function pushTick({ now = new Date(), send = sendWebPush } = {}) {
  const db = (await readDb()) || {};
  if (!db.profile) return { rang: 0, sent: 0, familySent: 0 };
  const subs = migrateSubscriptions(db.pushSubscriptions || []);
  const today = istDate(now);
  const yesterday = addDays(today, -1);
  const migrated = JSON.stringify(subs) !== JSON.stringify(db.pushSubscriptions || []);

  // Loved-one reminders go only to lovedOne devices.
  const loved = lovedOneSubs(subs);
  let sent = 0;
  let rang = 0;
  const gone = new Set();
  const ring = loved.length ? toRing(dueNow(remindersOf(db.profile), db.reminderLog || [], now), db.pushSent) : [];
  if (ring.length) {
    const parent = db.profile.parentCallName || "";
    for (const due of ring) {
      const r = await sendAll(loved, (sub) => buildPayload(due, sub.text, parent), send);
      sent += r.sent;
      r.gone.forEach((e) => gone.add(e));
    }
    rang = ring.length;
  }

  // Family alerts go only to family devices, once per occurrence.
  const family = familySubs(subs);
  const familySentKeys = new Set(db.familyPushSent || []);
  const familyToSend = [];
  if (family.length) {
    const sorted = [...(db.checkins || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const todayCheckin = sorted.filter((c) => c.date === today).at(-1) || null;
    for (const a of instantFamilyAlerts({ checkin: todayCheckin, profile: db.profile })) {
      if (!familySentKeys.has(a.key)) familyToSend.push({ ...a, tag: a.key.replace(/[^A-Za-z0-9@:_-]/g, "").slice(0, 60) });
    }
    for (const a of missedMedicineAlerts({ reminders: remindersOf(db.profile), log: db.reminderLog || [], now, profile: db.profile })) {
      if (!familySentKeys.has(a.key)) familyToSend.push({ ...a, tag: a.key.replace(/[^A-Za-z0-9@:_-]/g, "").slice(0, 60) });
    }
    if (shouldSendDaily(now, db.profile, db.familyPushSent || [])) {
      familyToSend.push({
        key: dailyKey(today),
        type: "daily",
        title: "Orlo",
        body: dailyUpdateText({ profile: db.profile, checkin: todayCheckin, reminders: remindersOf(db.profile), log: db.reminderLog || [], now }),
        tag: dailyKey(today),
      });
    }
    if (shouldSendWeekly(now, db.profile, db.familyPushSent || [])) {
      const note = weeklyNoteText(db);
      if (note) {
        familyToSend.push({ key: weeklyKey(today), type: "weekly", title: "Orlo", body: weeklyPushText({ profile: db.profile, note }), tag: weeklyKey(today) });
      }
    }
  }
  let familySent = 0;
  for (const a of familyToSend) {
    const r = await sendAll(family, () => familyPayload({ title: a.title, body: a.body, tag: a.tag }), send);
    familySent += r.sent;
    r.gone.forEach((e) => gone.add(e));
  }

  if (!ring.length && !familyToSend.length && !gone.size && !migrated) return { rang: 0, sent: 0, familySent: 0 };
  await updateDb((cur) => {
    const curSubs = migrateSubscriptions(cur.pushSubscriptions || []);
    return {
      ...cur,
      pushSent: pruneSent([...(cur.pushSent || []), ...ring.map(ringKey)], today, yesterday),
      familyPushSent: pruneFamilySent([...(cur.familyPushSent || []), ...familyToSend.map((a) => a.key)], today),
      pushSubscriptions: curSubs.filter((s) => !gone.has(s.endpoint)),
    };
  });
  return { rang: ring.length, sent, familySent };
}

// A test ring. `role` narrows it: "family" rings only family phones,
// "lovedOne" only the loved one's phones, anything else rings every phone.
export async function pushTest({ send = sendWebPush, role = null } = {}) {
  const db = (await readDb()) || {};
  const subs = migrateSubscriptions(db.pushSubscriptions || []);
  const targets =
    role === "family" ? familySubs(subs) : role === "lovedOne" ? lovedOneSubs(subs) : subs;
  const parent = (db.profile && db.profile.parentCallName) || "";
  const due = { key: "test", reminderId: "test", date: "", time: "", label: "", snoozes: 3 };
  let r;
  if (role === "family") {
    r = await sendAll(
      targets,
      () => ({ ...familyPayload({ title: "Orlo", body: "Family alerts are on. Orlo will ring this phone when something needs you.", tag: "test" }), test: true }),
      send
    );
  } else {
    r = await sendAll(
      targets,
      (sub) => ({ ...buildPayload(due, sub.text, parent), body: cleanText(sub.text).test, test: true }),
      send
    );
  }
  if (r.gone.size) {
    await updateDb((cur) => ({ ...cur, pushSubscriptions: (migrateSubscriptions(cur.pushSubscriptions || [])).filter((s) => !r.gone.has(s.endpoint)) }));
  }
  return { devices: targets.length, sent: r.sent };
}

// Right after a check-in saves (and again after Prism labels it): ring the
// family's phones for urgent, safety and scam answers. Fire-and-forget for the
// caller — a push failure never breaks the check-in.
export async function notifyFamilyForCheckin(checkinId, { send = sendWebPush } = {}) {
  try {
    const db = (await readDb()) || {};
    const family = familySubs(migrateSubscriptions(db.pushSubscriptions || []));
    if (!family.length || !checkinId) return { sent: 0 };
    const checkin = (db.checkins || []).find((c) => c.id === checkinId);
    if (!checkin) return { sent: 0 };
    const fresh = instantFamilyAlerts({ checkin, profile: db.profile }).filter(
      (a) => !(db.familyPushSent || []).includes(a.key)
    );
    if (!fresh.length) return { sent: 0 };
    let sent = 0;
    const gone = new Set();
    for (const a of fresh) {
      const r = await sendAll(family, () => familyPayload({ title: a.title, body: a.body, tag: a.key.replace(/[^A-Za-z0-9@:_-]/g, "").slice(0, 60) }), send);
      sent += r.sent;
      r.gone.forEach((e) => gone.add(e));
    }
    await updateDb((cur) => ({
      ...cur,
      familyPushSent: pruneFamilySent([...(cur.familyPushSent || []), ...fresh.map((a) => a.key)], istDate(new Date())),
      pushSubscriptions: (migrateSubscriptions(cur.pushSubscriptions || [])).filter((s) => !gone.has(s.endpoint)),
    }));
    return { sent };
  } catch (err) {
    console.warn("[push] family notify failed:", err.message);
    return { sent: 0 };
  }
}

export function startPushLoop() {
  const tick = () => pushTick().catch((err) => console.warn("[push] tick failed:", err.message));
  setTimeout(tick, 5000).unref();
  setInterval(tick, TICK_MS).unref();
}
