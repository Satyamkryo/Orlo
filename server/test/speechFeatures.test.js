import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeFeatures, tokenize, countEntries, countRepeats, isOpenTurn } from "../src/lib/speechFeatures.js";
import { styleLists, STYLE_KEYS, TONE_LANGS } from "../src/lib/toneLexicon.js";
import { createApp } from "../src/index.js";
import { writeDbAtomic } from "../src/lib/store.js";
import { buildEmptyDb, defaultProfile } from "../src/lib/seed.js";

const turn = (transcript, extra = {}) => ({
  questionId: "ask_meal",
  transcript,
  englishTranscript: transcript,
  inputMethod: "voice",
  retries: 0,
  ...extra,
});

describe("toneLexicon", () => {
  it("has every list for all 11 languages", () => {
    expect(TONE_LANGS).toHaveLength(11);
    for (const lang of TONE_LANGS) {
      const lists = styleLists(lang);
      for (const key of STYLE_KEYS) expect(lists[key].length, `${lang}.${key}`).toBeGreaterThan(2);
    }
  });
  it("falls back to English for an unknown language", () => {
    expect(styleLists("xx-XX")).toBe(styleLists("en-IN"));
  });
});

describe("tokenize and match", () => {
  it("keeps Indic marks inside words", () => {
    expect(tokenize("मुझे थकान है।")).toEqual(["मुझे", "थकान", "है"]);
  });
  it("matches Indic stems and phrases, Latin words exactly", () => {
    const hi = styleLists("hi-IN");
    expect(countEntries(tokenize("बहुत थकान और थकी हूँ"), hi.neg)).toBe(2);
    expect(countEntries(tokenize("सब कुछ ठीक है"), hi.abs)).toBe(1);
    const en = styleLists("en-IN");
    expect(countEntries(tokenize("it hurts a lot"), en.neg)).toBe(0); // whole words only
    expect(countEntries(tokenize("my knee is hurting"), en.neg)).toBe(1);
  });
  it("uses '=' for exact-word entries (Marathi 'mi' must not match 'mitha')", () => {
    const mr = styleLists("mr-IN");
    expect(countEntries(tokenize("मी बाहेर गेले"), mr.self)).toBe(1);
    expect(countEntries(tokenize("मीठ जास्त आहे"), mr.self)).toBe(0);
  });
});

describe("computeFeatures", () => {
  it("returns all-null features for no turns (never zeros)", () => {
    const f = computeFeatures([]);
    expect(Object.values(f).every((v) => v === null)).toBe(true);
  });

  it("counts words, rate, latency and pauses from timing", () => {
    const f = computeFeatures(
      [
        turn("I ate a little rice and dal", { speechSeconds: 4, latencySeconds: 2, pauses: 1 }),
        turn("Not much else to say", { speechSeconds: 3, latencySeconds: 3, pauses: 0, questionId: "ask_outing" }),
      ],
      { language: "en-IN" }
    );
    expect(f.wordsPerAnswer).toBe(6);
    expect(f.speechRate).toBe(1.71); // 12 words / 7 s
    expect(f.responseLatency).toBe(2.5);
    expect(f.pausesPerAnswer).toBe(0.5);
    expect(f.noAnswerRate).toBe(0);
  });

  it("leaves timing null when the client sent none (typed answers)", () => {
    const f = computeFeatures([turn("Had some tea", { inputMethod: "typed" })]);
    expect(f.speechRate).toBeNull();
    expect(f.responseLatency).toBeNull();
    expect(f.pausesPerAnswer).toBeNull();
    expect(f.wordsPerAnswer).toBe(3);
  });

  it("ignores medicine and button turns for open-answer features", () => {
    const med = { questionId: "ask_med", transcript: "yes took it today", inputMethod: "voice" };
    expect(isOpenTurn(med)).toBe(false);
    expect(computeFeatures([med]).wordsPerAnswer).toBeNull();
  });

  it("measures noAnswerRate, silences and retries", () => {
    const f = computeFeatures([
      turn("", { silences: 1, retries: 2 }),
      turn("I slept well", { silences: 0, retries: 0 }),
    ]);
    expect(f.noAnswerRate).toBe(0.5);
    expect(f.silences).toBe(1);
    expect(f.retries).toBe(2);
    expect(f.wordsPerAnswer).toBe(3);
  });

  it("finds self-focus, negative, minimising and absolutist words in English", () => {
    const f = computeFeatures([turn("I am fine, nothing to worry about. I feel tired and alone, nobody came, I never go out.")]);
    expect(f.selfFocus).toBeGreaterThan(0.1);
    expect(f.negativeWords).toBeGreaterThanOrEqual(3);
    expect(f.minimisingPhrases).toBeGreaterThanOrEqual(1);
    expect(f.absolutistWords).toBeGreaterThan(0);
  });

  it("works in Hindi without a key (native word lists)", () => {
    const f = computeFeatures([turn("मैं ठीक हूँ, कुछ नहीं। थकान है और अकेली हूँ, कोई नहीं आया। कल जाऊँगी।")], { language: "hi-IN" });
    expect(f.selfFocus).toBeGreaterThan(0);
    expect(f.minimisingPhrases).toBeGreaterThanOrEqual(1);
    expect(f.negativeWords).toBeGreaterThanOrEqual(2);
    expect(f.futureTalk).toBeGreaterThanOrEqual(1);
  });

  it("uses the English translation to cover other languages", () => {
    const f = computeFeatures(
      [turn("எனக்கு தனிமை", { englishTranscript: "I feel sad and lonely and tired" })],
      { language: "ta-IN" }
    );
    expect(f.negativeWords).toBeGreaterThanOrEqual(3);
  });

  it("only measures lexical variety on 15+ words", () => {
    expect(computeFeatures([turn("one two three four five six")]).lexicalVariety).toBeNull();
    const long = "the cat sat on the mat and the dog sat on the rug while it rained outside today";
    expect(computeFeatures([turn(long)]).lexicalVariety).toBeGreaterThan(0.5);
  });

  it("counts a story repeated inside one check-in", () => {
    const story = "The neighbour came and we talked about the old temple";
    expect(countRepeats([story, "Then I rested.", story.toLowerCase()])).toBe(1);
    expect(countRepeats(["short one", "short one"])).toBe(0);
    const f = computeFeatures([turn(story), turn(`${story}.`, { questionId: "ask_outing" })]);
    expect(f.repetition).toBe(1);
  });
});

describe("POST /api/checkins stores features", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-features-"));
  process.env.DATA_DIR = tmp;
  let server;
  let base;
  beforeAll(async () => {
    await writeDbAtomic({ ...buildEmptyDb(), profile: defaultProfile(), state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const send = (turns) =>
    fetch(`${base}/api/checkins`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startedAt: "2026-11-28T08:00:00+05:30",
        completedAt: "2026-11-28T08:02:00+05:30",
        language: "en-IN",
        speechProvider: "browser",
        turns,
      }),
    });

  it("saves features and keeps missing timing as null", async () => {
    const res = await send([
      { questionId: "ask_meal", prompt: "", transcript: "Just some rice, not hungry", inputMethod: "voice", speechSeconds: 3, latencySeconds: 1.5, pauses: 1 },
      { questionId: "ask_anything", prompt: "", transcript: "No", inputMethod: "typed" },
    ]);
    expect(res.status).toBe(201);
    const { checkin } = await res.json();
    expect(checkin.features.wordsPerAnswer).toBe(3);
    expect(checkin.features.responseLatency).toBe(1.5);
    expect(checkin.turns[1].speechSeconds).toBeNull();
    expect(checkin.turns[1].pauses).toBeNull();
  });

  it("rejects negative or non-numeric timing", async () => {
    const bad = await send([{ questionId: "ask_meal", prompt: "", transcript: "x", speechSeconds: -1 }]);
    expect(bad.status).toBe(400);
    const bad2 = await send([{ questionId: "ask_meal", prompt: "", transcript: "x", pauses: "two" }]);
    expect(bad2.status).toBe(400);
  });
});
