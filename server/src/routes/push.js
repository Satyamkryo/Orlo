import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { cleanSubscription, cleanText, cleanRole } from "../lib/pushPlan.js";
import { pushInfo, pushTest } from "../lib/push.js";
import { familySubs, lovedOneSubs, migrateSubscriptions } from "../lib/familyNotify.js";

export const pushRouter = Router();

const bad = (res, message) => res.status(400).json({ error: { code: "BAD_REQUEST", message } });
const MAX_DEVICES = 5;

// GET /api/push/key: the public key the apps subscribe with.
pushRouter.get("/push/key", (_req, res) => {
  const info = pushInfo();
  res.json(info);
});

// GET /api/push/status: how many phones ring (Family Settings). Counts are split
// by role; `devices` stays the total so older clients keep working.
pushRouter.get("/push/status", async (_req, res) => {
  try {
    const db = (await readDb()) || {};
    const subs = migrateSubscriptions(db.pushSubscriptions || []);
    res.json({
      enabled: pushInfo().enabled,
      devices: subs.length,
      lovedOneDevices: lovedOneSubs(subs).length,
      familyDevices: familySubs(subs).length,
    });
  } catch (err) {
    console.warn("[push] status failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not read push status." } });
  }
});

// POST /api/push/subscribe { subscription, lang, role, text: { reminder, done, later, test } }
// Saves (or refreshes) one phone. role is "lovedOne" (default, reminder rings)
// or "family" (alert rings from Family Settings). The words come from the
// loved one's app so the notification is in their language.
pushRouter.post("/push/subscribe", async (req, res) => {
  const body = req.body || {};
  const sub = cleanSubscription(body.subscription);
  if (!sub) return bad(res, "subscription must be a Web Push subscription from a known push service.");
  const lang = typeof body.lang === "string" && /^[a-z]{2}-IN$/.test(body.lang) ? body.lang : "en-IN";
  const role = cleanRole(body.role);
  const entry = { ...sub, lang, role, text: cleanText(body.text), savedAt: new Date().toISOString() };
  try {
    await updateDb((cur) => {
      const others = (migrateSubscriptions(cur.pushSubscriptions || [])).filter((s) => s.endpoint !== sub.endpoint);
      return { ...cur, pushSubscriptions: [...others, entry].slice(-MAX_DEVICES) };
    });
    res.json({ ok: true, role });
  } catch (err) {
    console.warn("[push] subscribe failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not save the subscription." } });
  }
});

// POST /api/push/unsubscribe { endpoint }
pushRouter.post("/push/unsubscribe", async (req, res) => {
  const endpoint = req.body && req.body.endpoint;
  if (typeof endpoint !== "string" || !endpoint) return bad(res, "endpoint is required.");
  try {
    await updateDb((cur) => ({ ...cur, pushSubscriptions: (migrateSubscriptions(cur.pushSubscriptions || [])).filter((s) => s.endpoint !== endpoint) }));
    res.json({ ok: true });
  } catch (err) {
    console.warn("[push] unsubscribe failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not remove the subscription." } });
  }
});

// POST /api/push/test { role? }: ring the phones once, now. role "family" rings
// only family phones (Family Settings "Send a test"), "lovedOne" only the
// loved one's phones, anything else rings every phone.
pushRouter.post("/push/test", async (req, res) => {
  try {
    const role = req.body && (req.body.role === "family" || req.body.role === "lovedOne") ? req.body.role : null;
    const r = await pushTest({ role });
    if (!r.devices) return res.status(404).json({ error: { code: "NOT_FOUND", message: "No phone has turned on reminders yet." } });
    res.json(r);
  } catch (err) {
    console.warn("[push] test failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not send the test." } });
  }
});
