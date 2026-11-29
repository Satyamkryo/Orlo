// In-page event bus for live sync between the two showcase phones
// (same document) plus 4 s polling for separate devices.

export const EVENTS = {
  CHECKIN_SAVED: "orlo:checkin-saved",
  LINKED: "orlo:linked",
  PROFILE_UPDATED: "orlo:profile-updated",
  RESET: "orlo:reset",
};

export function emit(name) {
  window.dispatchEvent(new CustomEvent(name));
}

export function on(name, handler) {
  const listener = () => handler();
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener);
}
