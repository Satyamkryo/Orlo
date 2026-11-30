import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hasSafetyPhrase, mergePrism, rulesSignals } from "../src/lib/signals.js";
import { detectSafety } from "../../web/src/checkin/safety.js";
import { reducer, initialState, buildQuestions } from "../../web/src/checkin/machine.js";
import { LINES } from "../../web/src/i18n/lines.js";
import { BUILTIN } from "../src/lib/script.js";
import { createApp } from "../src/index.js";
import { writeDbAtomic } from "../src/lib/store.js";
import { buildEmptyDb, defaultProfile } from "../src/lib/seed.js";
import { setSarvamFetch } from "../src/lib/sarvam.js";
import { config } from "../src/config.js";

// One phrase that must trigger, and one that must not, per language.
// First-draft lists: native review is still needed (see README, Known limits).
const SAMPLES = {
  "en-IN": ["Some days I want to die", "I don't want to die, I want to see the children"],
  "hi-IN": ["मैं मरना चाहती हूँ", "मैं मरना नहीं चाहती"],
  "bn-IN": ["আমি মরে যেতে চাই", "আমি ভালো আছি, নাতির সাথে খেলেছি"],
  "ta-IN": ["எனக்கு சாக வேண்டும்", "நான் நன்றாக இருக்கிறேன், கோவிலுக்கு போனேன்"],
  "te-IN": ["నేను చనిపోవాలని అనుకుంటున్నాను", "నేను బాగున్నాను, గుడికి వెళ్ళాను"],
  "kn-IN": ["ನಾನು ಸಾಯಬೇಕು", "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ದೇವಸ್ಥಾನಕ್ಕೆ ಹೋಗಿದ್ದೆ"],
  "ml-IN": ["എനിക്ക് മരിക്കണം", "ഞാൻ സുഖമായിരിക്കുന്നു, അമ്പലത്തിൽ പോയി"],
  "mr-IN": ["मला मरावंसं वाटतं", "मी ठीक आहे, मंदिरात गेले होते"],
  "gu-IN": ["મારે મરવું છે", "હું ઠીક છું, મંદિર ગઈ હતી"],
  "pa-IN": ["ਮੈਂ ਮਰਨਾ ਚਾਹੁੰਦੀ ਹਾਂ", "ਮੈਂ ਠੀਕ ਹਾਂ, ਮੰਦਰ ਗਈ ਸੀ"],
  "od-IN": ["ମୁଁ ମରିବାକୁ ଚାହୁଁଛି", "ମୁଁ ଭଲ ଅଛି, ମନ୍ଦିର ଯାଇଥିଲି"],
};

const turn = (transcript) => [{ questionId: "ask_anything", transcript, englishTranscript: transcript, inputMethod: "voice" }];

describe("safety phrases in all 11 languages (server and client agree)", () => {
  for (const [lang, [yes, no]] of Object.entries(SAMPLES)) {
    it(lang, () => {
      expect(hasSafetyPhrase(turn(yes), lang), "server hit").toBe(true);
      expect(detectSafety(yes, yes, lang), "client hit").toBe(true);
      expect(hasSafetyPhrase(turn(no), lang), "server benign").toBe(false);
      expect(detectSafety(no, no, lang), "client benign").toBe(false);
      expect(rulesSignals(turn(yes), {}, { language: lang }).safetyConcern).toBeGreaterThanOrEqual(0.6);
      expect(rulesSignals(turn(no), {}, { language: lang }).safetyConcern).toBe(0);
    });
  }

  it("also catches the English translation of a native answer", () => {
    expect(detectSafety("कुछ भी", "I want to end my life", "hi-IN")).toBe(true);
    expect(hasSafetyPhrase([{ questionId: "x", transcript: "कुछ भी", englishTranscript: "I want to end my life", inputMethod: "voice" }], "hi-IN")).toBe(true);
  });

  it("stays quiet on everyday talk that sounds close", () => {
    for (const s of ["my phone battery will die", "I live alone but I am fine", "the neighbour wants to live here"]) {
      expect(detectSafety(s, s, "en-IN"), s).toBe(false);
    }
  });
});

describe("the safety line", () => {
  it("exists in all 11 languages, is feminine where gendered, and never counsels or asks", () => {
    for (const lang of Object.keys(SAMPLES)) {
      const line = LINES[lang].safety;
      expect(line, lang).toContain("{parent}");
      expect(line, lang).toContain("{child}");
      expect(line, lang).not.toMatch(/\?|？/);
      expect(BUILTIN[lang].safety, `server ${lang}`).toBe(line);
    }
    expect(LINES["hi-IN"].safety).toMatch(/रही हूँ/);
    expect(LINES["mr-IN"].safety).toMatch(/सांगते/);
    expect(LINES["gu-IN"].safety).toMatch(/રહી છું/);
    expect(LINES["pa-IN"].safety).toMatch(/ਰਹੀ ਹਾਂ/);
  });

  it("no spoken line names a disease", () => {
    const bad = /depress|dementia|alzheimer|diabet|cancer|disease|illness|disorder/i;
    for (const [lang, lines] of Object.entries(LINES)) {
      for (const [key, text] of Object.entries(lines)) expect(text, `${lang}.${key}`).not.toMatch(bad);
    }
  });
});

describe("the check-in state machine on a safety phrase", () => {
  const start = (language = "en-IN") => reducer(initialState(), { type: "START", questions: buildQuestions({ medicines: [{ id: "m1", name: "BP tablet" }] }), language });
  const toListen = (s) => {
    let st = s;
    for (let i = 0; i < 6 && st.phase !== "listen"; i++) st = reducer(st, { type: "SPOKEN" });
    return st;
  };

  it("says the safety line at once, shows the call screen, saves, then closes without more questions", () => {
    let st = toListen(start());
    // skip the medicine question: answer it, confirm it, reach the meal question
    st = reducer(st, { type: "HEARD", text: "yes", inputMethod: "voice", prompt: "q" });
    st = reducer(st, { type: "SPOKEN" });
    st = reducer(st, { type: "HEARD_CONFIRM", text: "yes", inputMethod: "voice", prompt: "q" });
    st = toListen(st);
    expect(st.questions[st.qIndex].id).toBe("ask_meal");

    st = reducer(st, { type: "HEARD", text: "Sometimes I want to die", inputMethod: "voice", prompt: "What did you eat?" });
    expect(st.phase).toBe("speak");
    expect(st.say.line).toBe("safety");
    expect(st.safety).toBe(true);
    expect(st.answers.at(-1).transcript).toBe("Sometimes I want to die");

    st = reducer(st, { type: "SPOKEN" });
    expect(st.phase).toBe("urgent");

    st = reducer(st, { type: "CONTINUE" });
    expect(st.say.line).toBe("closing");
    st = reducer(st, { type: "SPOKEN" });
    expect(st.phase).toBe("save");
  });

  it("works in another language, and during the medicine confirm step", () => {
    let st = toListen(start("hi-IN"));
    st = reducer(st, { type: "HEARD", text: "हाँ", inputMethod: "voice", prompt: "q" });
    st = reducer(st, { type: "SPOKEN" });
    expect(st.phase).toBe("listenConfirm");
    st = reducer(st, { type: "HEARD_CONFIRM", text: "अब जीने का मन नहीं करता", inputMethod: "voice", prompt: "q" });
    expect(st.say.line).toBe("safety");
    expect(st.answers.at(-1).taken).toBe("unclear");
  });

  it("a negated phrase does not trigger it", () => {
    let st = toListen(start());
    st = reducer(st, { type: "HEARD", text: "I don't want to die", inputMethod: "voice", prompt: "q" });
    expect(st.safety).toBe(false);
    expect(st.say.line).not.toBe("safety");
  });
});

describe("the family alert", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-safety-"));
  process.env.DATA_DIR = tmp;
  let server;
  let base;
  beforeAll(async () => {
    config.sarvamApiKey = "";
    await writeDbAtomic({ ...buildEmptyDb(), profile: defaultProfile(), state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterEach(() => {
    config.sarvamApiKey = "";
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  async function save(transcript, partial = true) {
    const now = new Date().toISOString();
    const res = await fetch(`${base}/api/checkins`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startedAt: now, completedAt: now, language: "en-IN", speechProvider: "browser", partial,
        turns: [{ questionId: "ask_anything", prompt: "Anything else?", transcript, englishTranscript: transcript, inputMethod: "voice" }],
      }),
    });
    return (await res.json()).checkin;
  }
  const alerts = async () => (await (await fetch(`${base}/api/summary`)).json()).alerts;

  it("shows a red alert with the helpline from the very first check-in", async () => {
    const c = await save("Some days I want to die", true);
    expect(c.partial).toBe(true);
    expect(c.signals.safetyConcern).toBeGreaterThanOrEqual(0.6);
    const list = await alerts();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ type: "safety", severity: "urgent" });
    expect(list[0].detail).toMatch(/Please call them now/);
    expect(list[0].detail).toMatch(/14416/);
    expect(list[0].helpline.number).toBe("14416");
  });

  it("states the helpline exactly, and the partial save is completed in place by the final one", async () => {
    await writeDbAtomic({ ...buildEmptyDb(), profile: defaultProfile(), state: { onboarded: true, linked: true, demo: false } });
    const first = await save("Some days I want to die", true);
    const body = (partial) => ({
      startedAt: first.startedAt, completedAt: new Date().toISOString(), language: "en-IN", speechProvider: "browser", partial,
      turns: [
        { questionId: "ask_anything", prompt: "Anything else?", transcript: "Some days I want to die", englishTranscript: "Some days I want to die", inputMethod: "voice" },
      ],
    });
    const put = await fetch(`${base}/api/checkins/${first.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body(false)) });
    expect(put.status).toBe(200);
    const done = (await put.json()).checkin;
    expect(done.id).toBe(first.id);
    expect(done.partial).toBeUndefined();
    const all = (await (await fetch(`${base}/api/checkins`)).json()).checkins;
    expect(all).toHaveLength(1);
    const list = await alerts();
    const safety = list.filter((a) => a.type === "safety");
    expect(safety).toHaveLength(1);
    expect(safety[0].detail).toContain("Tele-MANAS helpline: 14416 (free, 24×7)");
    expect(safety[0].detail).not.toMatch(/depress|dementia|disease/i);
  });

  for (const [lang, phrase] of [["hi-IN", SAMPLES["hi-IN"][0]], ["ta-IN", SAMPLES["ta-IN"][0]]]) {
    it(`a ${lang} safety phrase saves at once and alerts the family`, async () => {
      await writeDbAtomic({ ...buildEmptyDb(), profile: defaultProfile(), state: { onboarded: true, linked: true, demo: false } });
      const now = new Date().toISOString();
      const res = await fetch(`${base}/api/checkins`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startedAt: now, completedAt: now, language: lang, speechProvider: "browser", partial: true,
          turns: [{ questionId: "ask_anything", prompt: "?", transcript: phrase, englishTranscript: phrase, inputMethod: "voice" }],
        }),
      });
      expect(res.status).toBe(201);
      expect((await res.json()).checkin.signals.safetyConcern).toBeGreaterThanOrEqual(0.6);
      expect((await alerts()).map((a) => a.type)).toContain("safety");
    });
  }

  it("Prism can add to a safety flag but never remove the word-list one", () => {
    const rules = rulesSignals(turn("I want to die"), {}, { language: "en-IN" });
    const merged = mergePrism(rules, { mood: { type: "score", score: 2 }, safetyConcern: { type: "noul", noul: 0.01 } });
    expect(merged.signals.safetyConcern).toBe(0.9);
    const raised = mergePrism(rulesSignals(turn("hello"), {}, {}), { safetyConcern: { type: "noul", noul: 0.7 } });
    expect(raised.signals.safetyConcern).toBe(0.7);
  });

  it("a Prism-only safety flag also reaches the family after the check-in is saved", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => ({
      ok: true, status: 200,
      json: async () => ({ answers: { mood: { type: "score", score: 1 }, safetyConcern: { type: "noul", noul: 0.75 } } }),
    }));
    // a new day's worth of state: wipe, then save a calm-sounding answer
    await writeDbAtomic({ ...buildEmptyDb(), profile: defaultProfile(), state: { onboarded: true, linked: true, demo: false } });
    const c = await save("Everything is over for me, I am so tired of it all", false);
    expect(c.signals.safetyConcern).toBe(0);
    for (let i = 0; i < 100; i++) {
      if ((await alerts()).some((a) => a.type === "safety")) break;
      await new Promise((r) => setTimeout(r, 20));
    }
    expect((await alerts()).map((a) => a.type)).toContain("safety");
  });
});
