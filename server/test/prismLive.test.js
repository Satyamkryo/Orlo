// Live check of Sarvam Prism against the labelled fixtures. Skipped unless
// PRISM_LIVE=1 and SARVAM_API_KEY is set. It costs a few calls and is only for
// confirming Sarvam's calibration on our own wording; the normal suite never
// touches the network.
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { decide } from "../src/lib/sarvam.js";
import { config } from "../src/config.js";
import { prismQuestions, prismState, mergePrism, rulesSignals } from "../src/lib/signals.js";

const require = createRequire(import.meta.url);
const FIXTURES = require("./fixtures/prism/answers.json");
const live = process.env.PRISM_LIVE === "1" && Boolean(config.sarvamApiKey);

const read = {
  lonely: (s) => s.emotions.lonely, sad: (s) => s.emotions.sad, worried: (s) => s.emotions.worried,
  hopeless: (s) => s.emotions.hopeless, content: (s) => s.emotions.content, grateful: (s) => s.emotions.grateful,
  bored: (s) => s.emotions.bored, playingDown: (s) => s.playingDown, burden: (s) => s.burdenTalk,
  safety: (s) => s.safetyConcern, sleepPoor: (s) => s.sleepPoor, tired: (s) => 1 - Math.min(1, s.energy / 2),
};

describe.skipIf(!live)("Sarvam Prism, live", () => {
  it("agrees with at least 85% of the labelled fixtures", async () => {
    let right = 0;
    let total = 0;
    for (const f of FIXTURES) {
      const turns = [{ questionId: "ask_anything", prompt: f.q, transcript: f.native, englishTranscript: f.english || f.native, inputMethod: "voice" }];
      const answers = await decide(prismState(turns, { language: f.lang }), prismQuestions());
      const merged = mergePrism(rulesSignals(turns, {}, { language: f.lang }), answers);
      for (const [key, want] of Object.entries(f.expect)) {
        total += 1;
        if ((read[key](merged.signals) >= 0.5) === want) right += 1;
      }
    }
    console.log(`[prism-live] ${right}/${total}`);
    expect(right / total).toBeGreaterThanOrEqual(0.85);
  }, 120000);
});
