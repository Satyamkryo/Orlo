import { describe, it, expect } from "vitest";
import { LINES, resolveScript, hasBuiltinLines } from "../../web/src/i18n/lines.js";

describe("resolveScript (language fallback)", () => {
  it("uses built-in lines and voice for en-IN and hi-IN", () => {
    expect(resolveScript("hi-IN", null)).toEqual({ lines: LINES["hi-IN"], speakLang: "hi-IN" });
    expect(resolveScript("en-IN", null)).toEqual({ lines: LINES["en-IN"], speakLang: "en-IN" });
    expect(hasBuiltinLines("hi-IN")).toBe(true);
    expect(hasBuiltinLines("ta-IN")).toBe(false);
  });

  it("falls back to English lines in an English voice without a translation", () => {
    for (const script of [null, { lang: "ta-IN", source: "fallback-en", lines: LINES["en-IN"] }]) {
      expect(resolveScript("ta-IN", script)).toEqual({ lines: LINES["en-IN"], speakLang: "en-IN" });
    }
  });

  it("uses translated lines in the chosen voice, keeping English for missing ids", () => {
    const script = { lang: "ta-IN", source: "translated", lines: { greeting: "Vanakkam, {parent}." } };
    const { lines, speakLang } = resolveScript("ta-IN", script);
    expect(speakLang).toBe("ta-IN");
    expect(lines.greeting).toBe("Vanakkam, {parent}.");
    expect(lines.ask_meal).toBe(LINES["en-IN"].ask_meal);
  });

  it("treats a missing language as en-IN", () => {
    expect(resolveScript(undefined, null).speakLang).toBe("en-IN");
  });
});
