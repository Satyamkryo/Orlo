import { calmText } from "../lib/tone.js";
import { Router } from "express";
import multer from "multer";
import { transcribeTurn, speakText, SarvamError } from "../lib/sarvam.js";
import { config } from "../config.js";
import { SUPPORTED_LANGS } from "./profile.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const speechRouter = Router();

function sarvamStatus(err, res) {
  if (err instanceof SarvamError) {
    const status = err.code === "PROVIDER_ERROR" ? 502 : 503;
    return res.status(status).json({ error: { code: err.code, message: err.message } });
  }
  console.warn("[speech] failed:", err.message);
  return res.status(502).json({ error: { code: "PROVIDER_ERROR", message: "Speech failed." } });
}

// Key gate runs before the upload is parsed: without a key the client must
// fall back to browser speech, and no audio should be required.
speechRouter.post("/stt", (req, res, next) => {
  if (!config.sarvamApiKey) {
    return res.status(503).json({ error: { code: "KEY_NOT_SET", message: "Sarvam key not set." } });
  }
  return upload.single("audio")(req, res, (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: { code: "BAD_REQUEST", message: "audio upload must be under 10 MB." } });
    }
    return next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "audio file is required." } });
  }
  const lang = typeof req.body.lang === "string" ? req.body.lang : "unknown";
  try {
    const out = await transcribeTurn(req.file.buffer, req.file.mimetype, lang);
    // Length only, never the words: helps tell "nothing heard" from a failure.
    console.log(`[stt] ${lang} ${Math.round(req.file.size / 1024)} KB -> ${out.transcript ? out.transcript.length + " chars" : "empty"}`);
    return res.json(out);
  } catch (err) {
    return sarvamStatus(err, res);
  }
});

speechRouter.post("/tts", async (req, res) => {
  const { text, lang } = req.body || {};
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "text is required." } });
  }
  if (!SUPPORTED_LANGS.includes(lang)) {
    return res.status(400).json({
      error: { code: "BAD_REQUEST", message: `lang must be one of: ${SUPPORTED_LANGS.join(", ")}.` },
    });
  }
  try {
    // Calm the line before it is voiced: no exclamations read as excitement.
    const { audio } = await speakText(calmText(text), lang);
    res.type("audio/wav");
    return res.send(audio);
  } catch (err) {
    return sarvamStatus(err, res);
  }
});
