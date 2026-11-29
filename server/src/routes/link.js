import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";
import { generateCode, codeExpiry, claimLink } from "../lib/link.js";

export const linkRouter = Router();

// New random 6-digit code, valid 24 hours. Requires onboarding first.
linkRouter.post("/link/code", async (_req, res) => {
  try {
    const db = await readDb();
    if (!db || !db.state || !db.state.onboarded) {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "Complete setup first." } });
    }
    const now = new Date();
    const code = generateCode();
    const expiresAt = codeExpiry(now);
    await updateDb((current) => ({
      ...current,
      link: { code, expiresAt, linkedAt: null },
    }));
    return res.json({ code, expiresAt });
  } catch (err) {
    console.warn("[link] code failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not create code." } });
  }
});

// Claim a code from the parent phone.
linkRouter.post("/link/claim", async (req, res) => {
  const code = typeof (req.body && req.body.code) === "string" ? req.body.code.trim() : "";
  if (!code) {
    return res
      .status(400)
      .json({ error: { code: "BAD_REQUEST", message: "code must be a 6-digit string." } });
  }
  try {
    const db = await readDb();
    const result = claimLink(db && db.link, code, new Date());
    if (!result.ok) {
      const message =
        result.reason === "no-code"
          ? "No code yet. Ask your family to create one."
          : result.reason === "expired"
            ? "That code expired. Ask your family for a new one."
            : "That code didn't work. Check the code and try again.";
      return res.status(400).json({ error: { code: "BAD_REQUEST", message } });
    }
    const now = new Date().toISOString();
    const next = await updateDb((current) => ({
      ...current,
      link: { ...(current.link || {}), linkedAt: now },
      state: { ...(current.state || {}), linked: true },
    }));
    return res.json({ ok: true, profile: next.profile });
  } catch (err) {
    console.warn("[link] claim failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not claim code." } });
  }
});
