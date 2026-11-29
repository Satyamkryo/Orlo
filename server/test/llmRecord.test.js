import { describe, it, expect } from "vitest";
import { parseLlmRecord, buildLlmMessages } from "../src/lib/llmRecord.js";
import { extractTurns } from "../src/lib/extract.js";

const profile = { medicines: [{ id: "m1", name: "BP tablet" }, { id: "m2", name: "Sugar tablet" }] };
const turns = [
  { questionId: "ask_med", medicineId: "m1", transcript: "haan le li", englishTranscript: "yes" },
  { questionId: "ask_med", medicineId: "m2", transcript: "pata nahi", englishTranscript: "not sure" },
  { questionId: "ask_meal", transcript: "sirf khichdi", englishTranscript: "only khichdi" },
  { questionId: "ask_outing", transcript: "ghar par", englishTranscript: "at home" },
  { questionId: "ask_anything", transcript: "ghutne mein dard", englishTranscript: "knee pain" },
];
const rules = extractTurns(turns, profile);

const good = () => ({
  medicines: [{ id: "m1", taken: "yes" }, { id: "m2", taken: "no" }],
  meal: "khichdi",
  ateWell: false,
  wentOut: false,
  metPeople: false,
  pain: [{ bodyPart: "Knee", words: "knee pain" }],
  mood: "low",
  urgent: false,
  urgentWords: [],
  medicalQuestion: false,
});
const parse = (v, t = turns, r = rules) =>
  parseLlmRecord(typeof v === "string" ? v : JSON.stringify(v), { turns: t, rulesRecord: r });

describe("parseLlmRecord", () => {
  it("accepts valid JSON and returns the extract.js shape", () => {
    const rec = parse(good());
    expect(Object.keys(rec).sort()).toEqual(Object.keys(rules).sort());
    expect(rec.medicines).toEqual([
      { id: "m1", name: "BP tablet", taken: "yes" },
      { id: "m2", name: "Sugar tablet", taken: "no" },
    ]);
    expect(rec.pain).toEqual([{ bodyPart: "knee", words: "knee pain" }]);
    expect(rec.mood).toBe("low");
  });

  it("accepts JSON inside code fences", () => {
    expect(parse("```json\n" + JSON.stringify(good()) + "\n```")).not.toBeNull();
    expect(parse("```\n" + JSON.stringify(good()) + "\n```")).not.toBeNull();
  });

  it("returns null for non-JSON, arrays and empty input", () => {
    expect(parse("sorry, I cannot")).toBeNull();
    expect(parse("[]")).toBeNull();
    expect(parse("")).toBeNull();
    expect(parseLlmRecord(undefined, { turns, rulesRecord: rules })).toBeNull();
  });

  it("returns null when a field is missing", () => {
    for (const k of Object.keys(good())) {
      const g = good();
      delete g[k];
      expect(parse(g), k).toBeNull();
    }
  });

  it("returns null for wrong types", () => {
    const bad = [
      { meal: 5 }, { ateWell: "yes" }, { wentOut: 1 }, { metPeople: "no" }, { urgent: "false" },
      { medicalQuestion: null }, { urgentWords: "fall" }, { urgentWords: [1] }, { pain: {} },
      { pain: [{ bodyPart: "knee" }] }, { medicines: "yes" },
    ];
    for (const patch of bad) expect(parse({ ...good(), ...patch }), JSON.stringify(patch)).toBeNull();
  });

  it("returns null for unknown enum values", () => {
    expect(parse({ ...good(), mood: "angry" })).toBeNull();
    expect(parse({ ...good(), medicines: [{ id: "m1", taken: "maybe" }, { id: "m2", taken: "no" }] })).toBeNull();
  });

  it("returns null when medicines do not match the profile", () => {
    expect(parse({ ...good(), medicines: [{ id: "m1", taken: "yes" }] })).toBeNull();
    expect(parse({ ...good(), medicines: [{ id: "m1", taken: "yes" }, { id: "zz", taken: "no" }] })).toBeNull();
  });

  it("keeps a confirmed taken value over the LLM", () => {
    const confirmed = turns.map((t) => (t.medicineId === "m2" ? { ...t, taken: "yes" } : t));
    const r = extractTurns(confirmed, profile);
    const rec = parse(good(), confirmed, r);
    expect(rec.medicines.find((m) => m.id === "m2").taken).toBe("yes");
  });

  it("takes the LLM value when nothing was confirmed", () => {
    expect(parse(good()).medicines.find((m) => m.id === "m2").taken).toBe("no");
  });

  it("adds an urgent flag from the LLM but never removes the rules one", () => {
    const added = parse({ ...good(), urgent: true, urgentWords: ["fall"] });
    expect(added.urgent).toBe(true);
    expect(added.urgentWords).toEqual(["fall"]);

    const fell = [...turns.slice(0, 4), { questionId: "ask_anything", transcript: "I fell", englishTranscript: "I fell" }];
    const r = extractTurns(fell, profile);
    expect(r.urgent).toBe(true);
    const kept = parse(good(), fell, r);
    expect(kept.urgent).toBe(true);
    expect(kept.urgentWords).toContain("fell");
  });
});

describe("buildLlmMessages", () => {
  it("sends questions and both transcripts, and no keys", () => {
    const msgs = buildLlmMessages(turns, profile);
    expect(msgs[0].role).toBe("system");
    const data = JSON.parse(msgs[1].content);
    expect(data).toHaveLength(5);
    expect(data[4]).toMatchObject({ questionId: "ask_anything", nativeTranscript: "ghutne mein dard", englishTranscript: "knee pain" });
  });
});
