import { describe, it, expect } from "vitest";
import { calmText } from "../src/lib/tone.js";
import { guardSay } from "../src/lib/agentGuard.js";

describe("calm tone", () => {
  it("turns exclamations into plain stops and keeps one plain question mark", () => {
    expect(calmText("Wonderful! You took it!!")).toBe("Wonderful. You took it.");
    expect(calmText("Really?! That hurts?")).toBe("Really? That hurts?");
    expect(calmText("बहुत अच्छा! दवा ले ली।")).toBe("बहुत अच्छा. दवा ले ली।");
    expect(calmText("Okay, good.")).toBe("Okay, good.");
  });

  it("every guarded model line comes out calm", () => {
    expect(guardSay("Okay, that is good to hear!", { lang: "en-IN", fallback: "" }).say).toBe("Okay, that is good to hear.");
  });
});
import { asQuestion } from "../src/lib/agent.js";
describe("questions stay questions", () => {
  it("ends a question with a question mark", () => {
    expect(asQuestion("माँ, BP की tablet आज ली क्या।")).toBe("माँ, BP की tablet आज ली क्या?");
    expect(asQuestion("Did you sleep well.")).toBe("Did you sleep well?");
    expect(asQuestion("Did you eat?")).toBe("Did you eat?");
  });
});
