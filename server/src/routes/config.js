import { Router } from "express";
import { config } from "../config.js";
import { canCall, readUsage } from "../lib/usage.js";

export const configRouter = Router();

configRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});

configRouter.get("/config", async (_req, res) => {
  const hasKey = Boolean(config.sarvamApiKey);
  let sarvamReason = hasKey ? "ok" : "key_not_set";
  let sarvamUsage = null;
  if (hasKey) {
    try {
      const usage = await readUsage();
      sarvamUsage = { used: usage.calls, limit: config.dailyCallLimit };
      if (!(await canCall(config.dailyCallLimit))) {
        sarvamReason = "limit_reached";
      }
    } catch (err) {
      console.warn("[config] usage check failed:", err.message);
    }
  }
  res.json({
    sarvamEnabled: sarvamReason === "ok",
    sarvamReason,
    sarvamUsage,
    llmExtract: sarvamReason === "ok",
    version: config.version,
  });
});
