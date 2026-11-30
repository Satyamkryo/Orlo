import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The loved one's screens need tap targets of at least 72 px (AGENTS.md, Quality).
// This reads the source: no button, link or text field on those screens may use a
// fixed height or width below 72 px (h-14 = 56 px, h-16 = 64 px, min-h-[60px], ...).
const web = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "src");
const FILES = [
  "screens/ParentTalk.jsx", "screens/ParentHistory.jsx", "screens/ParentLink.jsx",
  "components/HistoryCard.jsx", "components/NumberPad.jsx", "components/YesNoButtons.jsx",
  "components/UrgentBanner.jsx", "components/ReminderPrompt.jsx",
];

function px(token) {
  const m = /^(?:min-h-|h-|w-)(\d+(?:\.\d+)?)$/.exec(token);
  if (m) return Number(m[1]) * 4;
  const b = /^(?:min-h-|h-|w-)\[(\d+)px\]$/.exec(token);
  return b ? Number(b[1]) : null;
}

describe("loved one's tap targets", () => {
  for (const file of FILES) {
    it(`${file}: every button, link and input is at least 72 px`, () => {
      const src = fs.readFileSync(path.join(web, file), "utf8");
      const tags = src.match(/<(button|Link|a|input)\b[^>]*?className=(?:\{`[^`]*`\}|"[^"]*")/gs) || [];
      for (const tag of tags) {
        const cls = (tag.match(/className=(?:\{`([^`]*)`\}|"([^"]*)")/s) || []).slice(1).join(" ");
        for (const token of cls.split(/\s+/)) {
          const size = px(token);
          if (size !== null) expect(size, `${file}: ${token}`).toBeGreaterThanOrEqual(72);
        }
      }
    });
  }
});
