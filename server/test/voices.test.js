import { describe, it, expect } from "vitest";
import { pickFemaleVoice, isFemaleVoice, isMaleVoice, isLatinText, voicesForLang } from "../../web/src/speech/voices.js";
import { LINES } from "../../web/src/i18n/lines.js";

const v = (name, lang) => ({ name, lang });

describe("pickFemaleVoice", () => {
  it("prefers a known female voice for the language", () => {
    const voices = [v("Microsoft Madhur Online (Natural) - Hindi (India)", "hi-IN"), v("Microsoft Swara Online (Natural) - Hindi (India)", "hi-IN")];
    const r = pickFemaleVoice(voices, "hi-IN");
    expect(r.level).toBe(1);
    expect(r.voice.name).toMatch(/Swara/);
  });

  it("treats Chrome's Google voice in an Indian script as female", () => {
    const r = pickFemaleVoice([v("Google हिन्दी", "hi-IN")], "hi-IN");
    expect(r).toMatchObject({ level: 1 });
  });

  it("never picks a known male voice at level 2", () => {
    const only = pickFemaleVoice([v("Microsoft Hemant - Hindi (India)", "hi-IN")], "hi-IN");
    expect(only.voice).toBeNull();
    const mixed = pickFemaleVoice([v("Microsoft Hemant - Hindi (India)", "hi-IN"), v("Some Hindi Voice", "hi-IN")], "hi-IN");
    expect(mixed.level).toBe(2);
    expect(mixed.voice.name).toBe("Some Hindi Voice");
  });

  it("falls back to a female en-IN voice (level 3) when the language has none", () => {
    const voices = [v("Microsoft Prabhat Online - English (India)", "en-IN"), v("Microsoft Neerja Online (Natural) - English (India)", "en-IN")];
    const r = pickFemaleVoice(voices, "ta-IN");
    expect(r.level).toBe(3);
    expect(r.voice.name).toMatch(/Neerja/);
  });

  it("returns nothing when only male voices exist", () => {
    expect(pickFemaleVoice([v("Google UK English Male", "en-GB")], "en-IN").voice).toBeNull();
    expect(pickFemaleVoice([], "hi-IN")).toEqual({ voice: null, level: 0 });
  });

  it("matches Chrome's 'or' tag for Odia and underscore tags", () => {
    expect(voicesForLang([v("Google ଓଡ଼ିଆ", "or-IN")], "od-IN")).toHaveLength(1);
    expect(voicesForLang([v("Lekha", "hi_IN")], "hi-IN")).toHaveLength(1);
  });

  it("female beats male by name for common devices", () => {
    expect(isFemaleVoice(v("Google UK English Female", "en-GB"))).toBe(true);
    expect(isMaleVoice(v("Google UK English Female", "en-GB"))).toBe(false);
    expect(isMaleVoice(v("Google UK English Male", "en-GB"))).toBe(true);
    expect(isFemaleVoice(v("Lekha", "hi-IN"))).toBe(true);
    expect(isFemaleVoice(v("Veena", "en-IN"))).toBe(true);
    expect(isMaleVoice(v("Rishi", "en-IN"))).toBe(true);
  });

  it("detects Latin text", () => {
    expect(isLatinText("Good morning")).toBe(true);
    expect(isLatinText("नमस्ते Maa")).toBe(false);
  });
});

// Orlo is a woman: where a language marks gender, first-person verbs must be feminine.
const MASCULINE_FIRST_PERSON = {
  "hi-IN": [/रहा हूँ/, /दूँगा/, /सुनता/, /करता हूँ/],
  "mr-IN": [/ऐकतो/, /सांगतो/, /विचारतो/, /करतो/],
  "gu-IN": [/રહ્યો છું/, /સાંભળું છું/],
  "pa-IN": [/ਰਿਹਾ ਹਾਂ/, /ਦਿਆਂਗਾ/, /ਕਰਾਂਗਾ/],
};

describe("every line uses the feminine first person", () => {
  for (const [lang, bad] of Object.entries(MASCULINE_FIRST_PERSON)) {
    it(`${lang}: no masculine forms`, () => {
      for (const [id, text] of Object.entries(LINES[lang])) {
        for (const re of bad) expect(text, `${lang} ${id}`).not.toMatch(re);
      }
    });
  }

  it("the core first-person lines carry the feminine form", () => {
    expect(LINES["hi-IN"].retry_silence).toMatch(/सुन रही हूँ/);
    expect(LINES["hi-IN"].urgent).toMatch(/रही हूँ/);
    expect(LINES["hi-IN"].closing).toMatch(/दूँगी/);
    expect(LINES["mr-IN"].retry_silence).toMatch(/ऐकते/);
    expect(LINES["gu-IN"].retry_silence).toMatch(/રહી છું/);
    expect(LINES["pa-IN"].retry_silence).toMatch(/ਰਹੀ ਹਾਂ/);
  });
});
