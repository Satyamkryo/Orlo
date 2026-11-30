// Keeps a phone field to numbers only: digits, with one optional "+" at the
// start for a country code. Typing or pasting letters, spaces or symbols
// drops them. Capped at 15 digits (the longest international number).
export function phoneInput(value) {
  const text = String(value || "");
  const plus = text.trimStart().startsWith("+") ? "+" : "";
  return plus + text.replace(/\D/g, "").slice(0, 15);
}