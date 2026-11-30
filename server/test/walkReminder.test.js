import { describe, it, expect } from "vitest";
import { extractTurns } from "../src/lib/extract.js";
import { applyRecordPatch } from "../src/lib/signals.js";

const profile = { reminders: [{ id: "r3", type: "walk", label: "Evening walk" }] };
const walkTurn = (said) => ({ questionId: "ask_rem_done", reminderId: "r3", transcript: said, englishTranscript: said });

describe("walk reminder sets went out", () => {
  it("a yes to the walk counts as went out, even if the outing answer was no", () => {
    const r = extractTurns([walkTurn("haan"), { questionId: "ask_outing", transcript: "No", englishTranscript: "No" }], profile);
    expect(r.wentOut).toBe(true);
  });
  it("a no to the walk records stayed in", () => {
    expect(extractTurns([walkTurn("nahi")], profile).wentOut).toBe(false);
  });
  it("a no to the walk does not undo going to the temple", () => {
    const r = extractTurns([walkTurn("no"), { questionId: "ask_outing", transcript: "I went to the temple", englishTranscript: "I went to the temple" }], profile);
    expect(r.wentOut).toBe(true);
  });
  it("Prism saying went out does not undo a no to the walk", () => {
    const r = extractTurns([walkTurn("no")], profile);
    expect(applyRecordPatch(r, { wentOut: true }).wentOut).toBe(false);
  });
  it("Prism saying stayed home does not undo a confirmed walk", () => {
    const r = extractTurns([walkTurn("yes")], profile);
    expect(applyRecordPatch(r, { wentOut: false }).wentOut).toBe(true);
  });
});