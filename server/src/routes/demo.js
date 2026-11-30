import { Router } from "express";
import { readDb, writeDbAtomic } from "../lib/store.js";
import { clearAudio } from "./audio.js";
import { buildSeedDb, buildEmptyDb, defaultProfile } from "../lib/seed.js";

export const demoRouter = Router();

// Wipe, run the fixed 30-day seed, mark family onboarded + parent linked.
demoRouter.post("/demo/load", async (_req, res) => {
  try {
    const db = buildSeedDb(new Date());
    const now = new Date().toISOString();
    db.family = { phone: defaultProfile().childPhone, verified: true };
    db.link = { code: null, expiresAt: null, linkedAt: now };
    db.state = { onboarded: true, linked: true, demo: true };
    // The same phones stay subscribed for background reminders.
    db.pushSubscriptions = ((await readDb()) || {}).pushSubscriptions || [];
    await writeDbAtomic(db);
    clearAudio();
    console.log("[demo] loaded seed data");
    return res.json({ ok: true });
  } catch (err) {
    console.warn("[demo] load failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not load demo data." } });
  }
});

// Wipe to the empty first-start state.
demoRouter.post("/demo/reset", async (_req, res) => {
  try {
    await writeDbAtomic(buildEmptyDb());
    clearAudio();
    console.log("[demo] reset to empty state");
    return res.json({ ok: true });
  } catch (err) {
    console.warn("[demo] reset failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not reset." } });
  }
});
