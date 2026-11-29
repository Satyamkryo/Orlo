import { randomInt } from "node:crypto";

// Link-code helpers. Pure functions: randomness and time are injected.

// New random 6-digit code ("482913"). First digit is never 0.
export function generateCode(rand = () => randomInt(0, 10)) {
  let code = String(1 + randomInt(0, 9));
  for (let i = 1; i < 6; i++) code += String(rand());
  return code;
}

export function codeExpiry(now = new Date()) {
  return new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
}

export function isCodeValid(link, code, now = new Date()) {
  if (!link || typeof link.code !== "string" || link.code !== code) return false;
  if (!link.expiresAt) return false;
  return new Date(link.expiresAt).getTime() > now.getTime();
}

// Returns { ok: true } or { ok: false, reason } where reason is
// "no-code" | "wrong" | "expired".
export function claimLink(link, code, now = new Date()) {
  if (!link || !link.code) return { ok: false, reason: "no-code" };
  if (link.code !== code) return { ok: false, reason: "wrong" };
  if (!link.expiresAt || new Date(link.expiresAt).getTime() <= now.getTime()) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true };
}
