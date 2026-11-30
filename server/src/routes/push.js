import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { cleanSubscription, cleanText } from "../lib/pushPlan.js";
import { pushInfo, pushTest } from "../lib/push.js";

export const pushRouter = Router();

const bad = (res, message) => res.status(400).json({ error: { code: "BAD_REQUEST", message } });
const MAX_DEVICES = 5;

// GET /api/push/key: the public key the loved one's app subscribes with.
pushRouter.get("/push/key", (_req, res) => {
  const info = pushInfo();
  res.json(info);
});

// GET /api/push/status: how many phones will ring (family Settings). No endpoints.
pushRouter.get("/push/status", async (_req, res) => {
  try {
    const db = (await readDb()) || {};
    res.json({ enabled: pushInfo().enabled, devices: (db.pushSubscriptions || []).length });
  } catch (err) {
    console.warn("[push] status failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not read push status." } });
  }
});

// POST /api/push/subscribe { subscription, lang, text: { reminder, done, later, test } }
// Saves (or refreshes) one phone. The words come from the loved one's app so the
// notification is in their language.
pushRouter.post("/push/subscribe", async (req, res) => {
  const body = req.body || {};
  const sub = cleanSubscription(body.subscription);
  if (!sub) return bad(res, "subscription must be a Web Push subscription from a known push service.");
  const lang = typeof body.lang === "string" && /^[a-z]{2}-IN$/.test(body.lang) ? body.lang : "en-IN";
  const entry = { ...sub, lang, text: cleanText(body.text), savedAt: new Date().toISOString() };
  try {
    await updateDb((cur) => {
      const others = (cur.pushSubscriptions || []).filter((s) => s.endpoint !== sub.endpoint);
      return { ...cur, pushSubscriptions: [...others, entry].slice(-MAX_DEVICES) };
    });
    res.json({ ok: true });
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
    await updateDb((cur) => ({ ...cur, pushSubscriptions: (cur.pushSubscriptions || []).filter((s) => s.endpoint !== endpoint) }));
    res.json({ ok: true });
  } catch (err) {
    console.warn("[push] unsubscribe failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not remove the subscription." } });
  }
});

// POST /api/push/test: ring every saved phone once, now.
pushRouter.post("/push/test", async (_req, res) => {
  try {
    const r = await pushTest();
    if (!r.devices) return res.status(404).json({ error: { code: "NOT_FOUND", message: "No phone has turned on reminders yet." } });
    res.json(r);
  } catch (err) {
    console.warn("[push] test failed:", err.message);
    res.status(500).json({ error: { code: "PROVIDER_ERROR", message: "Could not send the test." } });
  }
});
