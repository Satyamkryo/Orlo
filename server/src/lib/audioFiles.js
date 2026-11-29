// Pure helpers for saved answer clips. File paths are built only from a
// validated check-in id and an integer turn index, never from raw input.

import path from "node:path";

export const MAX_CLIP_BYTES = 5 * 1024 * 1024;
export const MAX_TURNS = 50;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function isSafeCheckinId(id) {
  return typeof id === "string" && ID_PATTERN.test(id);
}

// "3" -> 3. Anything else (negative, decimal, "1e1", "../x") -> null.
export function parseTurnIndex(value) {
  if (typeof value !== "string" || !/^\d{1,2}$/.test(value)) return null;
  const n = Number(value);
  return n < MAX_TURNS ? n : null;
}

export function audioFileName(turn) {
  const n = typeof turn === "number" ? String(turn) : turn;
  const index = parseTurnIndex(n);
  if (index === null) return null;
  return `${index}.webm`;
}

export function audioRoot(dataDir) {
  return path.join(dataDir, "audio");
}

// Absolute path of a clip, or null when the id or turn is not safe.
export function audioPath(dataDir, checkinId, turn) {
  if (!isSafeCheckinId(checkinId)) return null;
  const name = audioFileName(turn);
  if (!name) return null;
  const root = audioRoot(dataDir);
  const full = path.join(root, checkinId, name);
  return full.startsWith(root + path.sep) ? full : null;
}

export function audioUrl(checkinId, turn) {
  return `/audio/${checkinId}/${turn}`;
}

// Browsers send audio/webm, sometimes with ";codecs=opus".
export function isWebmMime(mimetype) {
  return typeof mimetype === "string" && mimetype.split(";")[0].trim().toLowerCase() === "audio/webm";
}

// A WebM file starts with the EBML header 1A 45 DF A3.
export function looksLikeWebm(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length > 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  );
}
