// Keeps Orlo's spoken lines calm. The voice model reads "!" as excitement (and
// "?!" or "!!" as alarm), so an exclamation becomes a plain full stop and a
// question keeps one plain "?". Pure: no I/O.
export function calmText(text) {
  return String(text || "")
    .replace(/[?？]\s*[!！]+|[!！]+\s*[?？]/g, "?")
    .replace(/[!！]+/g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+([.?])/g, "$1")
    .trim();
}