// Picks the speech provider for a check-in. Sarvam (MediaRecorder +
// /api/stt|tts) when the server reports it enabled; browser speech otherwise.
// The hook falls back to browser silently on any Sarvam error.

import * as browser from "./browser.js";
import * as sarvam from "./sarvam.js";

export function getProvider({ sarvamEnabled } = {}) {
  if (sarvamEnabled) return { name: "sarvam", ...sarvam };
  return { name: "browser", ...browser };
}

export function getBrowserProvider() {
  return { name: "browser", ...browser };
}
