// Regenerates the client/server copies that must not drift:
//  - server/src/lib/scriptMore.js (spoken lines for the nine extra languages)
//    from web/src/i18n/linesMore.js
//  - web/src/checkin/wordsMore.js (yes/no/urgent/medical words for the client)
//    from server/src/lib/lexiconMore.js
// Run from server/: node scripts/syncScript.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LINES_MORE } from "../../web/src/i18n/linesMore.js";
import { BANK_LINES } from "../../web/src/i18n/linesBank.js";
import { MORE_LISTS } from "../src/lib/lexiconMore.js";
import { SAFETY_RAW } from "../src/lib/emotionLexicon.js";

// Screen-only keys never go to /api/script.
const SCREEN_ONLY = (key) => key.startsWith("history_") || key === "tap_to_talk" || key.startsWith("ui_") || key === "call_child" || key === "continue_ok";

const out = {};
for (const [lang, lines] of Object.entries(LINES_MORE)) {
  out[lang] = Object.fromEntries(Object.entries(lines).filter(([key]) => !SCREEN_ONLY(key)));
}

const body = `// GENERATED from web/src/i18n/linesMore.js by scripts/syncScript.mjs. Do not edit by hand.
// Spoken lines only. Not reviewed by native speakers (see web/src/i18n/lines.js).

export const BUILTIN_MORE = ${JSON.stringify(out, null, 2)};
`;

const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/lib/scriptMore.js");
fs.writeFileSync(target, body, "utf8");
console.log("wrote", target);

// The client only branches on these five lists (the server reads the rest).
const CLIENT_LISTS = ["YES", "NO", "URGENT", "NOT_URGENT", "MEDICAL"];
const words = Object.fromEntries(CLIENT_LISTS.map((key) => [key, MORE_LISTS[key]]));
const wordsBody = `// GENERATED from server/src/lib/lexiconMore.js by server/scripts/syncScript.mjs.
// Do not edit by hand. Not reviewed by native speakers.

export const MORE = ${JSON.stringify(words, null, 2)};
`;
const wordsTarget = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../web/src/checkin/wordsMore.js");
fs.writeFileSync(wordsTarget, wordsBody, "utf8");
console.log("wrote", wordsTarget);

// Safety phrases for all 11 languages, so the client can answer at once (spec 1.15 Safety).
const safetyBody = `// GENERATED from server/src/lib/emotionLexicon.js by server/scripts/syncScript.mjs.
// Do not edit by hand. First draft, NOT reviewed by native speakers.

export const SAFETY = ${JSON.stringify(SAFETY_RAW, null, 2)};
`;
const safetyTarget = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../web/src/checkin/safetyWords.js");
fs.writeFileSync(safetyTarget, safetyBody, "utf8");
console.log("wrote", safetyTarget);

// The question bank's lines are all spoken, so the whole table goes to the server.
const bankBody = `// GENERATED from web/src/i18n/linesBank.js by scripts/syncScript.mjs. Do not edit by hand.
// Not reviewed by native speakers (see web/src/i18n/lines.js).

export const BUILTIN_BANK = ${JSON.stringify(BANK_LINES, null, 2)};
`;
const bankTarget = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/lib/scriptBank.js");
fs.writeFileSync(bankTarget, bankBody, "utf8");
console.log("wrote", bankTarget);
