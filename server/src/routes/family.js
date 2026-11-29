import { Router } from "express";
import { readDb, updateDb } from "../lib/store.js";

export const DEMO_OTP = "123456";

function phoneOf(v) {
  return typeof v === "string" ? v.trim() : "";
}

export const familyRouter = Router();

// Mock signup: stores the phone, always returns the demo code.
familyRouter.post("/family/signup", async (req, res) => {
  const phone = phoneOf(req.body && req.body.phone);
  if (!phone) {
    return res
      .status(400)
      .json({ error: { code: "BAD_REQUEST", message: "phone must be a non-empty string." } });
  }
  try {
    await updateDb((db) => ({
      ...db,
      family: { phone, verified: (db.family && db.family.verified) || false },
    }));
    return res.json({ ok: true, demoOtp: DEMO_OTP });
  } catch (err) {
    console.warn("[family] signup failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not sign up." } });
  }
});

// Mock verify: 123456 always works.
familyRouter.post("/family/verify", async (req, res) => {
  const phone = phoneOf(req.body && req.body.phone);
  const otp = typeof (req.body && req.body.otp) === "string" ? req.body.otp.trim() : "";
  if (otp !== DEMO_OTP) {
    return res
      .status(400)
      .json({ error: { code: "BAD_REQUEST", message: "Wrong code, try 123456 (demo)" } });
  }
  try {
    const db = await readDb();
    const fallback = (db && db.family && db.family.phone) || "";
    await updateDb((current) => ({
      ...current,
      family: { phone: phone || fallback, verified: true },
    }));
    return res.json({ ok: true });
  } catch (err) {
    console.warn("[family] verify failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not verify." } });
  }
});
