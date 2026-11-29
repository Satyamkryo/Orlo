import { describe, it, expect } from "vitest";
import { LINES, resolveScript, hasBuiltinLines } from "../../web/src/i18n/lines.js";
import { BUILTIN } from "../src/lib/script.js";
import { SUPPORTED_LANGS } from "../src/routes/profile.js";

const ALL_LANGS = ["en-IN", "hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"];
// Screen-only keys: on the client, never spoken, never in /api/script.
const SCREEN_ONLY = (key) => key.startsWith("history_") || key === "tap_to_talk" || key.startsWith("ui_") || key === "call_child" || key === "continue_ok";
const placeholders = (text) => [...new Set(text.match(/\{[a-z]+\}/g) || [])].sort();

describe("resolveScript (language fallback)", () => {
  it("uses built-in lines and voice for every supported language", () => {
    for (const lang of ALL_LANGS) {
      expect(resolveScript(lang, null)).toEqual({ lines: LINES[lang], speakLang: lang });
      expect(hasBuiltinLines(lang), lang).toBe(true);
    }
    expect(hasBuiltinLines("xx-IN")).toBe(false);
  });

  it("falls back to English lines in an English voice for an unknown language", () => {
    for (const script of [null, { lang: "xx-IN", source: "fallback-en", lines: LINES["en-IN"] }]) {
      expect(resolveScript("xx-IN", script)).toEqual({ lines: LINES["en-IN"], speakLang: "en-IN" });
    }
  });

  it("uses translated lines in the chosen voice, keeping English for missing ids", () => {
    const script = { lang: "xx-IN", source: "translated", lines: { greeting: "Hello, {parent}." } };
    const { lines, speakLang } = resolveScript("xx-IN", script);
    expect(speakLang).toBe("xx-IN");
    expect(lines.greeting).toBe("Hello, {parent}.");
    expect(lines.ask_meal).toBe(LINES["en-IN"].ask_meal);
  });

  it("treats a missing language as en-IN", () => {
    expect(resolveScript(undefined, null).speakLang).toBe("en-IN");
  });
});

describe("built-in lines for all 11 languages", () => {
  it("covers every language the profile accepts", () => {
    expect([...SUPPORTED_LANGS].sort()).toEqual([...ALL_LANGS].sort());
    expect(Object.keys(LINES).sort()).toEqual([...ALL_LANGS].sort());
  });

  it("has every key in every language, and no empty lines", () => {
    const keys = Object.keys(LINES["en-IN"]);
    expect(keys).toContain("tap_to_talk");
    expect(keys.filter((k) => k.startsWith("history_"))).toHaveLength(7);
    for (const lang of ALL_LANGS) {
      expect(Object.keys(LINES[lang]).sort(), lang).toEqual([...keys].sort());
      for (const key of keys) {
        expect(LINES[lang][key].trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the {parent}, {child} and {medicine} placeholders intact", () => {
    for (const lang of ALL_LANGS) {
      for (const [key, english] of Object.entries(LINES["en-IN"])) {
        expect(placeholders(LINES[lang][key]), `${lang}.${key}`).toEqual(placeholders(english));
      }
    }
  });

  it("translates the lines instead of copying English", () => {
    for (const lang of ALL_LANGS.filter((l) => l !== "en-IN")) {
      for (const key of Object.keys(LINES["en-IN"])) {
        expect(LINES[lang][key], `${lang}.${key}`).not.toBe(LINES["en-IN"][key]);
      }
    }
  });

  it("matches the server table for every spoken key", () => {
    const spoken = Object.keys(LINES["en-IN"]).filter((k) => !SCREEN_ONLY(k));
    for (const lang of ALL_LANGS) {
      expect(Object.keys(BUILTIN[lang]).sort(), lang).toEqual([...spoken].sort());
      for (const key of spoken) expect(BUILTIN[lang][key], `${lang}.${key}`).toBe(LINES[lang][key]);
    }
  });
});
