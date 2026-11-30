import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-sarvam-"));
process.env.DATA_DIR = tmp;
process.env.SARVAM_API_KEY = "test-key";
process.env.SARVAM_DAILY_CALL_LIMIT = "2";

const { translateText, speakText, setSarvamFetch, SarvamError, voiceFor } = await import(
  "../src/lib/sarvam.js"
);

let fetchCalls = 0;

beforeEach(async () => {
  fetchCalls = 0;
  await fs.promises.rm(path.join(tmp, "usage.json"), { force: true });
  await fs.promises.rm(path.join(tmp, "cache"), { recursive: true, force: true });
  setSarvamFetch(async (url, options) => {
    fetchCalls += 1;
    const raw = options.body;
    const json = typeof raw === "string" ? JSON.parse(raw) : null;
    const field = (name) => (json ? json[name] : raw.get(name));
    if (url.endsWith("/translate")) {
      return { ok: true, json: async () => ({ translated_text: `T:${field("input")}` }) };
    }
    if (url.endsWith("/text-to-speech")) {
      // Orlo always asks for the female voice chosen for that language.
      expect(field("speaker")).toBe(voiceFor(field("language_code")).speaker);
      // Calm, steady speech in every language (Sarvam's default is 0.6).
      expect(field("temperature")).toBe(0.3);
      return {
        ok: true,
        json: async () => ({ audios: [Buffer.from("RIFFwav").toString("base64")] }),
      };
    }
    if (url.endsWith("/speech-to-text")) {
      const mode = field("mode");
      expect(field("language_code")).toBe("hi-IN");
      return {
        ok: true,
        json: async () =>
          mode === "transcribe"
            ? { transcript: "हाँ चाय के बाद ले ली", language_code: "hi-IN" }
            : { transcript: "Yes, took it after tea", language_code: "en" },
      };
    }
    throw new Error(`unexpected Sarvam URL: ${url}`);
  });
});

describe("sarvam client with cap", () => {
  it("translates, counts the call, and serves repeats from cache", async () => {
    const first = await translateText("Good morning.", "ta-IN");
    expect(first).toBe("T:Good morning.");
    expect(fetchCalls).toBe(1);

    const second = await translateText("Good morning.", "ta-IN");
    expect(second).toBe("T:Good morning.");
    expect(fetchCalls).toBe(1);
  });

  it("blocks new calls at the limit with LIMIT_REACHED", async () => {
    await translateText("one", "ta-IN");
    await speakText("two", "ta-IN");
    expect(fetchCalls).toBe(2);

    await expect(translateText("three", "ta-IN")).rejects.toMatchObject({
      code: "LIMIT_REACHED",
    });
    expect(fetchCalls).toBe(2);
  });

  it("serves cached TTS without counting or fetching", async () => {
    const first = await speakText("hello", "ta-IN");
    expect(first.cached).toBe(false);
    expect(fetchCalls).toBe(1);

    const second = await speakText("hello", "ta-IN");
    expect(second.cached).toBe(true);
    expect(fetchCalls).toBe(1);
  });

  it("transcribes and translates in parallel, counting both calls", async () => {
    const { transcribeTurn } = await import("../src/lib/sarvam.js");
    const out = await transcribeTurn(Buffer.from("fake-audio-bytes"), "audio/webm", "hi-IN");
    expect(out).toEqual({
      transcript: "हाँ चाय के बाद ले ली",
      englishTranscript: "Yes, took it after tea",
      language: "hi-IN",
    });
    expect(fetchCalls).toBe(2);
  });

  it("throws KEY_NOT_SET without a key", async () => {
    const saved = process.env.SARVAM_API_KEY;
    delete process.env.SARVAM_API_KEY;
    vi.resetModules();
    const fresh = await import("../src/lib/sarvam.js");
    process.env.SARVAM_API_KEY = saved;
    await expect(fresh.translateText("hi", "ta-IN")).rejects.toMatchObject({
      code: "KEY_NOT_SET",
    });
    expect(fresh.SarvamError).toBeDefined();
    expect(SarvamError).toBeDefined();
  });
});

describe("Orlo's voice per language", () => {
  it("uses a female v4 voice for every language, v3 ishita only as the fallback", () => {
    expect(voiceFor("hi-IN")).toEqual({ model: "bulbul:v4-flash", speaker: "shalini_hi_companion" });
    expect(voiceFor("en-IN")).toEqual({ model: "bulbul:v4-flash", speaker: "shalini_en_companion" });
    expect(voiceFor("te-IN").model).toBe("bulbul:v4-flash");
    for (const lang of ["od-IN", "ta-IN", "ml-IN", "pa-IN"]) expect(voiceFor(lang)).toEqual({ model: "bulbul:v4-flash", speaker: "shalini_hi_companion" });
    expect(voiceFor("xx-IN")).toEqual({ model: "bulbul:v3", speaker: "ishita" });
  });
});
