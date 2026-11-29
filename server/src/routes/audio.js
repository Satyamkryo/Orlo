import { Router } from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { readDb, updateDb } from "../lib/store.js";
import {
  MAX_CLIP_BYTES,
  audioPath,
  audioUrl,
  isSafeCheckinId,
  isWebmMime,
  looksLikeWebm,
  parseTurnIndex,
} from "../lib/audioFiles.js";

export const audioRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CLIP_BYTES } });

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function fail(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

// Saves the parent's answer clip for one turn. Optional: the check-in is
// already saved, so a failure here only means no player in Day detail.
audioRouter.post(
  "/checkins/:id/audio/:turn",
  async (req, res, next) => {
    const { id, turn } = req.params;
    const index = parseTurnIndex(turn);
    if (!isSafeCheckinId(id)) return fail(res, 404, "NOT_FOUND", "Check-in not found.");
    if (index === null) return fail(res, 400, "BAD_REQUEST", "turn must be a small whole number.");
    try {
      const db = await readDb();
      const all = db && Array.isArray(db.checkins) ? db.checkins : [];
      const found = all.find((c) => c.id === id);
      if (!found) return fail(res, 404, "NOT_FOUND", "Check-in not found.");
      if (!Array.isArray(found.turns) || index >= found.turns.length) {
        return fail(res, 404, "NOT_FOUND", "Turn not found.");
      }
    } catch (err) {
      console.warn("[audio] lookup failed:", err.message);
      return fail(res, 500, "PROVIDER_ERROR", "Could not save audio.");
    }
    return upload.single("audio")(req, res, (uploadErr) => {
      if (uploadErr) {
        return fail(res, 400, "BAD_REQUEST", "audio upload must be under 5 MB.");
      }
      return next();
    });
  },
  async (req, res) => {
    const file = req.file;
    if (!file) return fail(res, 400, "BAD_REQUEST", "audio file is required.");
    if (!isWebmMime(file.mimetype) || !looksLikeWebm(file.buffer)) {
      return fail(res, 400, "BAD_REQUEST", "audio must be a WebM recording.");
    }
    const { id, turn } = req.params;
    const index = parseTurnIndex(turn);
    const target = audioPath(dataDir(), id, String(index));
    if (!target) return fail(res, 400, "BAD_REQUEST", "Invalid audio path.");
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, file.buffer);
      fs.renameSync(tmp, target);
      const url = audioUrl(id, index);
      await updateDb((current) => {
        const all = (current && Array.isArray(current.checkins) && current.checkins) || [];
        return {
          ...current,
          checkins: all.map((c) =>
            c.id === id
              ? { ...c, turns: c.turns.map((t, i) => (i === index ? { ...t, audioUrl: url } : t)) }
              : c
          ),
        };
      });
      console.log("[audio] saved", id, index);
      return res.status(201).json({ audioUrl: url });
    } catch (err) {
      console.warn("[audio] save failed:", err.message);
      return fail(res, 500, "PROVIDER_ERROR", "Could not save audio.");
    }
  }
);

// Clips are served from the data volume, never from a raw path.
export function serveAudio(req, res) {
  const file = audioPath(dataDir(), req.params.id, req.params.turn);
  if (!file || !fs.existsSync(file)) {
    return fail(res, 404, "NOT_FOUND", "Audio not found.");
  }
  res.type("audio/webm");
  res.set("Cache-Control", "private, max-age=3600");
  return res.sendFile(file);
}

// Used by demo load/reset: the data wipe also removes saved clips.
export function clearAudio() {
  try {
    fs.rmSync(path.join(dataDir(), "audio"), { recursive: true, force: true });
  } catch (err) {
    console.warn("[audio] clear failed:", err.message);
  }
}
