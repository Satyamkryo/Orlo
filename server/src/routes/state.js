import { Router } from "express";
import { readDb } from "../lib/store.js";

export const stateRouter = Router();

stateRouter.get("/state", async (_req, res) => {
  try {
    const db = await readDb();
    if (!db || !db.state) {
      return res.json({ onboarded: false, linked: false, demo: false, link: null });
    }
    const link = db.link && db.link.code
      ? { code: db.link.code, expiresAt: db.link.expiresAt }
      : null;
    return res.json({
      onboarded: Boolean(db.state.onboarded),
      linked: Boolean(db.state.linked),
      demo: Boolean(db.state.demo),
      link,
    });
  } catch (err) {
    console.warn("[state] failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not read state." } });
  }
});
