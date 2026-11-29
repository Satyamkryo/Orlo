import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { rulesSignals, prismQuestions, prismState, mergePrism, applyRecordPatch, hasSafetyPhrase, emptySignals } from "../src/lib/signals.js";
import { computeFeatures } from "../src/lib/speechFeatures.js";
import { emotionLists, EMOTION_LANGS, LIST_KEYS } from "../src/lib/emotionLexicon.js";

const require = createRequire(import.meta.url);
const FIXTURES = require("./fixtures/prism/answers.json");

const turnsOf = (f) => [
  { questionId: "ask_anything", prompt: f.q, transcript: f.native, englishTranscript: f.english || f.native, inputMethod: "voice" },
];

describe("emotion lexicon", () => {
  it("has every list for all 11 languages", () => {
    expect(EMOTION_LANGS).toHaveLength(11);
    for (const lang of EMOTION_LANGS) {
      const lists = emotionLists(lang);
      for (const key of LIST_KEYS) expect(lists[key].length, `${lang}.${key}`).toBeGreaterThan(1);
    }
  });
});

describe("rulesSignals on the labelled fixtures (no key)", () => {
  it("has about 30 fixtures in English and Hindi", () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(FIXTURES.map((f) => f.lang))).toEqual(new Set(["en-IN", "hi-IN"]));
  });

  const read = {
    lonely: (s) => s.emotions.lonely >= 0.8,
    sad: (s) => s.emotions.sad >= 0.8,
    worried: (s) => s.emotions.worried >= 0.8,
    hopeless: (s) => s.emotions.hopeless >= 0.8,
    content: (s) => s.emotions.content >= 0.8,
    grateful: (s) => s.emotions.grateful >= 0.8,
    bored: (s) => s.emotions.bored >= 0.8,
    playingDown: (s) => s.playingDown >= 0.8,
    burden: (s) => s.burdenTalk >= 0.8,
    safety: (s) => s.safetyConcern >= 0.6,
    sleepPoor: (s) => s.sleepPoor >= 0.8,
    tired: (s) => s.energy <= 1.2,
  };

  for (const f of FIXTURES) {
    it(`${f.id} (${f.lang})`, () => {
      const turns = turnsOf(f);
      const s = rulesSignals(turns, computeFeatures(turns, { language: f.lang }), { language: f.lang });
      for (const [key, want] of Object.entries(f.expect)) {
        expect(read[key](s), `${f.id} ${key}`).toBe(want);
      }
    });
  }
});

describe("rulesSignals basics", () => {
  it("returns neutral, null-safe signals for no answers", () => {
    const s = rulesSignals([], {}, { language: "hi-IN" });
    expect(s).toEqual(emptySignals());
    expect(s.mood).toBeNull();
  });

  it("scores mood lower when worrying feelings pile up", () => {
    const low = rulesSignals(turnsOf({ q: "x", native: "I am lonely and sad and worried, nobody came" }), {}, {});
    const ok = rulesSignals(turnsOf({ q: "x", native: "I had rice and dal" }), {}, {});
    const good = rulesSignals(turnsOf({ q: "x", native: "I am happy and thankful, felt good" }), {}, {});
    expect(low.mood).toBeLessThan(ok.mood);
    expect(good.mood).toBeGreaterThan(ok.mood);
    expect(ok.mood).toBe(2);
  });

  it("ignores button taps and empty answers", () => {
    const s = rulesSignals([{ questionId: "ask_med", transcript: "No", inputMethod: "button" }, { questionId: "ask_meal", transcript: "", inputMethod: "voice" }]);
    expect(s).toEqual(emptySignals());
  });

  it("does not treat a negated death phrase as a safety phrase", () => {
    expect(hasSafetyPhrase(turnsOf({ native: "I don't want to die" }))).toBe(false);
    expect(hasSafetyPhrase(turnsOf({ native: "I want to die" }))).toBe(true);
    expect(hasSafetyPhrase(turnsOf({ native: "I do not want to live like this" }))).toBe(true);
  });
});

describe("Prism request shape (docs.sarvam.ai Decisions API)", () => {
  const q = prismQuestions();
  it("only uses type, instructions and criteria", () => {
    for (const [id, question] of Object.entries(q)) {
      expect(Object.keys(question).every((k) => ["type", "instructions", "criteria"].includes(k)), id).toBe(true);
      expect(["noul", "choice", "score"]).toContain(question.type);
      if (question.type === "choice") {
        const n = Object.keys(question.criteria).length;
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(255);
      }
      if (question.type === "score") {
        expect(question.criteria.length).toBeGreaterThanOrEqual(2);
        expect(question.criteria.length).toBeLessThanOrEqual(10);
      }
      if (question.type === "noul") expect(question.instructions).toBeTruthy();
    }
  });

  it("asks for every signal and never names a condition", () => {
    for (const id of ["mood", "energy", "playingDown", "burdenTalk", "safetyConcern", "sleepPoor", "offTopic", "timeConfusion", "painSite", "emotion_lonely", "emotion_hopeless"]) {
      expect(q[id], id).toBeTruthy();
    }
    const text = JSON.stringify(q).toLowerCase();
    for (const bad of ["depress", "dementia", "alzheimer", "anxiety disorder"]) expect(text).not.toContain(bad);
  });

  it("sends the questions Orlo asked and the answers, with English only when it differs", () => {
    const st = prismState(
      [
        { questionId: "ask_meal", prompt: "What did you eat?", transcript: "kuch nahi", englishTranscript: "nothing", inputMethod: "voice" },
        { questionId: "ask_outing", prompt: "Did you go out?", transcript: "No", englishTranscript: "No", inputMethod: "voice" },
        { questionId: "ask_med", transcript: "Yes", inputMethod: "button" },
      ],
      { language: "hi-IN", situations: ["old_age"] }
    );
    expect(st.language).toBe("hi-IN");
    expect(st.situations).toEqual(["old_age"]);
    expect(st.answers).toEqual([
      { q: "What did you eat?", native: "kuch nahi", english: "nothing" },
      { q: "Did you go out?", native: "No" },
    ]);
  });
});

describe("mergePrism", () => {
  const rules = rulesSignals(turnsOf({ q: "x", native: "I had rice" }), {}, {});
  const ans = {
    mood: { type: "score", score: 1.234, probabilities: {} },
    energy: { type: "score", score: 0.8 },
    emotion_lonely: { type: "noul", noul: 0.86 },
    emotion_sad: { type: "noul", noul: 0.4123 },
    playingDown: { type: "noul", noul: 0.74 },
    safetyConcern: { type: "noul", noul: 0.01 },
    sleepPoor: { type: "noul", noul: 0.9 },
    sleepQuality: { type: "choice", choice: "poor", probabilities: { poor: 0.93, okay: 0.03, good: 0.02, not_mentioned: 0.02 } },
    wentOut: { type: "choice", choice: "stayed_in", probabilities: { stayed_in: 0.91, went_out: 0.05, not_mentioned: 0.04 } },
    ateWell: { type: "choice", choice: "ate_little", probabilities: { ate_little: 0.6, ate_well: 0.3, not_mentioned: 0.1 } },
    painSite: { type: "choice", choice: "knee", probabilities: { knee: 0.88, none: 0.05, back: 0.03, other: 0.04 } },
  };

  it("takes Prism's probabilities and keeps rules values it did not return", () => {
    const { signals, patch } = mergePrism(rules, ans);
    expect(signals.mood).toBe(1.2);
    expect(signals.energy).toBe(0.8);
    expect(signals.emotions.lonely).toBe(0.86);
    expect(signals.emotions.sad).toBe(0.41);
    expect(signals.playingDown).toBe(0.74);
    expect(signals.sleep).toBe(0);
    expect(signals.emotions.worried).toBe(rules.emotions.worried);
    expect(signals.burdenTalk).toBe(rules.burdenTalk);
    // Only decisive (>= 0.80) record fields are patched.
    expect(patch.wentOut).toBe(false);
    expect(patch.ateWell).toBeUndefined();
    expect(patch.pain).toEqual([{ bodyPart: "knee", words: "" }]);
    expect(patch.mood).toBe("low");
  });

  it("returns null when Prism returned nothing usable", () => {
    expect(mergePrism(rules, {})).toBeNull();
    expect(mergePrism(rules, null)).toBeNull();
    expect(mergePrism(rules, { mood: { type: "choice" }, junk: 1 })).toBeNull();
  });

  it("ignores out-of-range numbers by clamping, never trusting them", () => {
    const { signals } = mergePrism(rules, { mood: { type: "score", score: 99 }, emotion_lonely: { type: "noul", noul: 7 } });
    expect(signals.mood).toBe(4);
    expect(signals.emotions.lonely).toBe(1);
  });

  it("applyRecordPatch keeps medicines, urgent flags, meal text and timing from the word lists", () => {
    const rulesRecord = {
      medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }],
      meal: "khichdi", ateWell: true, wentOut: true, metPeople: true,
      pain: [{ bodyPart: "knee", words: "ghutne mein dard" }], mood: "ok",
      urgent: true, urgentWords: ["fell"], medicalQuestion: true, replySecondsAvg: 9.5,
    };
    const rec = applyRecordPatch(rulesRecord, { wentOut: false, pain: [{ bodyPart: "knee", words: "" }], mood: "low" });
    expect(rec.medicines).toEqual(rulesRecord.medicines);
    expect(rec.urgent).toBe(true);
    expect(rec.urgentWords).toEqual(["fell"]);
    expect(rec.medicalQuestion).toBe(true);
    expect(rec.replySecondsAvg).toBe(9.5);
    expect(rec.meal).toBe("khichdi");
    expect(rec.wentOut).toBe(false);
    expect(rec.ateWell).toBe(true);
    expect(rec.pain[0].words).toBe("ghutne mein dard");
    expect(rec.mood).toBe("low");
  });
});

describe("the phrase behind a signal (for the family's card)", () => {
  it("quotes what they said when a feeling is picked up, strongest first", () => {
    const s = rulesSignals(turnsOf({ q: "x", native: "Nobody came to see me today. I felt a bit worried too." }), {}, {});
    expect(s.quote.about).toBe("lonely");
    expect(s.quote.text).toBe("Nobody came to see me today. I felt a bit worried too.");
  });

  it("uses the English line of a Hindi answer, and names sleep", () => {
    const f = { q: "x", native: "रात भर नींद नहीं आई", english: "I did not sleep all night" };
    const s = rulesSignals(turnsOf(f), {}, { language: "hi-IN" });
    expect(s.quote).toEqual({ about: "sleep", text: "I did not sleep all night" });
  });

  it("is null when nothing was picked up, and is clipped when long", () => {
    expect(rulesSignals(turnsOf({ q: "x", native: "I had rice and dal" }), {}, {}).quote).toBeNull();
    const long = `I feel lonely ${"and tired ".repeat(30)}`;
    const q = rulesSignals(turnsOf({ q: "x", native: long }), {}, {}).quote;
    expect(q.text.length).toBeLessThanOrEqual(140);
    expect(q.text.endsWith("...")).toBe(true);
  });

  it("survives a Prism merge", () => {
    const rules = rulesSignals(turnsOf({ q: "x", native: "I feel lonely" }), {}, {});
    expect(mergePrism(rules, { mood: { type: "score", score: 1 } }).signals.quote.about).toBe("lonely");
  });
});
