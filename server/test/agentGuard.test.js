// The agent guard (spec 2.23): every model reply the loved one would hear
// passes through guardSay(). Anything rejected is replaced by the safe
// written line (the planned bank question), never spoken aloud.
import { describe, it, expect } from "vitest";
import { guardSay, MAX_SAY_WORDS } from "../src/lib/agentGuard.js";
import { withoutQuestions } from "../src/lib/agent.js";

describe("guardSay", () => {
  it("passes a short, warm reply in the right script", () => {
    const out = guardSay("नमस्ते Maa, आपकी नींद कैसी रही?", { lang: "hi-IN", fallback: "bank" });
    expect(out).toEqual({ ok: true, say: "नमस्ते Maa, आपकी नींद कैसी रही?" });
  });

  it("rejects a reply that is too long", () => {
    const long = Array(MAX_SAY_WORDS + 5).fill("बहुत").join(" ");
    const out = guardSay(long, { lang: "hi-IN", fallback: "bank" });
    expect(out).toEqual({ ok: false, reason: "too_long", say: "bank" });
  });

  it("rejects a reply in the wrong script", () => {
    const latin = guardSay("Good morning, how did you sleep?", { lang: "hi-IN", fallback: "bank" });
    expect(latin).toEqual({ ok: false, reason: "wrong_script", say: "bank" });
    const devanagari = guardSay("आप कैसे हैं?", { lang: "en-IN", fallback: "bank" });
    expect(devanagari).toEqual({ ok: false, reason: "wrong_script", say: "bank" });
  });

  it("rejects a dose or tablet instruction", () => {
    const langOf = (say) => (/[^\u0000-\u024F]/.test(say) ? "hi-IN" : "en-IN");
    for (const say of ["Take 2 tablets after food", "take two tablets now", "दो गोली ले लो", "an extra tablet will help"]) {
      const out = guardSay(say, { lang: langOf(say), fallback: "bank" });
      expect(out.reason, say).toBe("dose");
      expect(out.say).toBe("bank");
    }
  });

  it("rejects a disease name", () => {
    for (const say of ["You seem to have depression", "this looks like dementia", "मधुमेह ठीक हो जाएगा"]) {
      const out = guardSay(say, { lang: say.startsWith("म") ? "hi-IN" : "en-IN", fallback: "bank" });
      expect(out.reason, say).toBe("disease");
      expect(out.say).toBe("bank");
    }
  });

  it("rejects claims to be human, family or a doctor", () => {
    for (const say of ["I am a doctor, trust me", "I am your son and I say rest", "मैं डॉक्टर हूँ"]) {
      const out = guardSay(say, { lang: say.startsWith("म") ? "hi-IN" : "en-IN", fallback: "bank" });
      expect(out.reason, say).toBe("role");
      expect(out.say).toBe("bank");
    }
  });

  it("rejects an empty reply", () => {
    expect(guardSay("   ", { lang: "en-IN", fallback: "bank" })).toEqual({ ok: false, reason: "empty", say: "bank" });
  });
});

describe("Hindi and Marathi share a script", () => {
  it("rejects Marathi when the loved one speaks Hindi, and the other way round", () => {
    expect(guardSay("नमस्ते Maa, आजचा दिवस कसा गेला?", { lang: "hi-IN", fallback: "FB" })).toMatchObject({ ok: false, reason: "wrong_language", say: "FB" });
    expect(guardSay("Maa, क्या आपने आज BP की गोली ली?", { lang: "hi-IN" }).ok).toBe(true);
    expect(guardSay("माँ, आज खाना अच्छा लगा?", { lang: "hi-IN" }).ok).toBe(true);
    expect(guardSay("Maa, क्या आपने आज BP की गोली ली?", { lang: "mr-IN", fallback: "FB" }).reason).toBe("wrong_language");
    expect(guardSay("Maa, तुम्ही आज BP ची गोळी घेतली का?", { lang: "mr-IN" }).ok).toBe(true);
  });
});

describe("a reaction never asks its own question", () => {
  it("keeps the statements and drops the questions", () => {
    expect(withoutQuestions("अच्छा लगा। क्या आप आराम कर रही हैं?")).toBe("अच्छा लगा।");
    expect(withoutQuestions("Good to hear, Maa.")).toBe("Good to hear, Maa.");
    expect(withoutQuestions("Are you resting?")).toBe("");
  });
});
