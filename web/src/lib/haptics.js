// Small haptic tap (20 ms) where the browser supports it. Never throws.
export function buzz(ms = 20) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(ms);
  } catch {
    // Vibration is a nicety.
  }
}
