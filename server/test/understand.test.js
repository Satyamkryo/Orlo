import { describe, it, expect } from "vitest";
import {
  normalizeAnswer, classifyYesNo, detectUrgent, detectMedical,
  YES, NO, URGENT, NOT_URGENT, MEDICAL,
} from "../../web/src/checkin/understand.js";
import { reducer, initialState, buildQuestions, toTurns } from "../../web/src/checkin/machine.js";
import { extractTurns } from "../src/lib/extract.js";
import * as lexicon from "../src/lib/lexicon.js";

describe("client classifyYesNo", () => {
  it("understands Devanagari, Hinglish and English yes", () => {
    for (const t of ["हाँ, मैंने ले ली", "हां ले ली", "जी हाँ", "हाँ।", "haan le li", "Yes, took it"]) {
      expect(classifyYesNo(t), t).toBe("yes");
    }
  });

  it("understands Devanagari, Hinglish and English no", () => {
    for (const t of ["नहीं, अभी नहीं", "नहीं ली", "भूल गई", "nahi", "No, I didn’t"]) {
      expect(classifyYesNo(t), t).toBe("no");
    }
  });

  it("does not match words inside longer words", () => {
    expect(classifyYesNo("")).toBe("unclear");
    expect(classifyYesNo("मैंने खाना खाया")).toBe("unclear");
    expect(classifyYesNo("I know")).toBe("unclear");
    expect(classifyYesNo("khana khaya")).toBe("unclear");
  });

  it("falls back to the English translation", () => {
    expect(classifyYesNo("நான் எடுத்தேன்", "Yes, I took it")).toBe("yes");
    expect(classifyYesNo("நான் மறந்துவிட்டேன்", "I forgot")).toBe("no");
    // The native verdict wins when it is clear.
    expect(classifyYesNo("नहीं ली", "Yes")).toBe("no");
  });

  it("treats chandrabindu and anusvara the same", () => {
    expect(normalizeAnswer("हाँ।")).toBe(normalizeAnswer("हां"));
  });
});

describe("client urgent and medical detection", () => {
  it("catches falls in Devanagari and Hinglish", () => {
    expect(detectUrgent("मैं गिर गई").length).toBeGreaterThan(0);
    expect(detectUrgent("main gir gayi").length).toBeGreaterThan(0);
    expect(detectUrgent("कल रात गिरी थी").length).toBeGreaterThan(0);
  });

  it("checks the English translation too", () => {
    expect(detectUrgent("நான் விழுந்தேன்", "I fell")).toContain("fell");
    expect(detectMedical("दो गोली ले सकती हूँ?")).toBe(true);
    expect(detectMedical("x", "Can I take two tablets?")).toBe(true);
  });

  it("stays quiet on ordinary answers", () => {
    expect(detectUrgent("हाँ, ले ली")).toEqual([]);
  });

  it("does not raise alarms for everyday English in the translation", () => {
    expect(detectUrgent("x", "My granddaughter, the girl, came over")).toEqual([]);
    expect(detectUrgent("x", "I took the blood pressure tablet")).toEqual([]);
    expect(detectUrgent("x", "I checked my blood sugar")).toEqual([]);
    expect(detectUrgent("x", "I couldn't fall asleep")).toEqual([]);
    expect(detectUrgent("x", "There was rainfall today")).toEqual([]);
  });

  it("still catches real emergencies in English", () => {
    expect(detectUrgent("x", "My blood pressure is high and I fell")).toContain("fell");
    expect(detectUrgent("x", "There was blood on my hand")).toContain("blood");
    expect(detectUrgent("x", "I had a fall")).toContain("fall");
    expect(detectUrgent("x", "I can't breathe")).toContain(normalizeAnswer("can't breathe"));
  });
});

describe("client polite and tag forms", () => {
  it("reads polite refusals as no", () => {
    for (const t of ["नहीं जी", "ना जी", "nahi ji", "जी नहीं"]) {
      expect(classifyYesNo(t), t).toBe("no");
    }
  });

  it("reads tag-question yes forms as yes", () => {
    for (const t of ["ले लिया ना", "हाँ जी", "le liya na"]) {
      expect(classifyYesNo(t), t).toBe("yes");
    }
  });

  it("does not count a tag ना right after a yes phrase as no", () => {
    for (const t of ["हाँ ना", "खा ली ना", "खा लिया ना", "हो गया ना", "haan na", "kha li na", "हाँ ना, ले ली"]) {
      expect(classifyYesNo(t), t).toBe("yes");
    }
  });

  it("still reads ना as no when it is not a tag", () => {
    for (const t of ["ना", "ना जी", "nahi na", "जी ना, नहीं ली"]) {
      expect(classifyYesNo(t), t).toBe("no");
    }
  });
});

describe("client urgent exclusions", () => {
  it("does not raise the banner for 'fallen asleep'", () => {
    expect(detectUrgent("x", "I had fallen asleep")).toEqual([]);
    expect(detectUrgent("x", "I had fallen in the bathroom")).toContain("fallen");
  });

  it("raises the banner for inflected English forms", () => {
    expect(detectUrgent("x", "I keep falling")).toContain("falling");
    expect(detectUrgent("x", "She was hospitalised")).toContain("hospitalised");
    expect(detectUrgent("x", "breathlessness since morning")).toContain("breathlessness");
    expect(detectUrgent("x", "My knee is bleeding")).toContain("bleeding");
    expect(detectUrgent("x", "I kept falling asleep")).toEqual([]);
    expect(detectUrgent("x", "She falls asleep early")).toEqual([]);
  });

  it("agrees with the server that 'I keep falling' is urgent", () => {
    expect(detectUrgent("x", "I keep falling").length).toBeGreaterThan(0);
    const record = extractTurns(
      [{ questionId: "ask_anything", prompt: "?", transcript: "x", englishTranscript: "I keep falling", inputMethod: "voice", retries: 0, replySeconds: 4 }],
      { medicines: [] }
    );
    expect(record.urgent).toBe(true);
  });
});

describe("client lists stay in sync with the server lexicon", () => {
  const pairs = [
    ["YES", lexicon.YES, YES],
    ["NO", lexicon.NO, NO],
    ["URGENT", lexicon.URGENT, URGENT],
    ["NOT_URGENT", lexicon.NOT_URGENT, NOT_URGENT],
    ["MEDICAL", lexicon.MEDICAL, MEDICAL],
  ];
  for (const [name, server, client] of pairs) {
    it(`client ${name} matches the server entries exactly`, () => {
      const serverN = [...new Set(server.map(normalizeAnswer).filter(Boolean))];
      const missing = serverN.filter((w) => !client.includes(w));
      const extra = client.filter((w) => !serverN.includes(w));
      expect(missing).toEqual([]);
      expect(extra).toEqual([]);
    });
  }
});

describe("check-in reducer with Hindi answers", () => {
  const profile = { medicines: [{ id: "m1", name: "BP tablet" }] };

  function toMedListen() {
    let s = reducer(initialState(), { type: "START", questions: buildQuestions(profile) });
    expect(s.say.line).toBe("greeting");
    s = reducer(s, { type: "SPOKEN" });
    expect(s.say.line).toBe("ask_med");
    s = reducer(s, { type: "SPOKEN" });
    expect(s.phase).toBe("listen");
    return s;
  }

  it("confirms a Devanagari yes instead of asking again", () => {
    let s = toMedListen();
    s = reducer(s, { type: "HEARD", text: "हाँ, ले ली", englishTranscript: null, inputMethod: "voice" });
    expect(s.say.line).toBe("confirm_med_yes");
    expect(s.say.line).not.toBe("retry_noise");
    s = reducer(s, { type: "SPOKEN" });
    expect(s.phase).toBe("listenConfirm");
    s = reducer(s, { type: "HEARD_CONFIRM", text: "जी हाँ", englishTranscript: null, inputMethod: "voice" });
    expect(s.say.line).toBe("ask_meal");
    expect(s.answers).toHaveLength(1);
    expect(s.answers[0].taken).toBe("yes");
  });

  it("uses the English translation when the native text is not recognised", () => {
    let s = toMedListen();
    s = reducer(s, {
      type: "HEARD",
      text: "दवाई सुबह चाय के साथ",
      englishTranscript: "Yes I took it",
      inputMethod: "voice",
    });
    expect(s.say.line).toBe("confirm_med_yes");
  });

  it("keeps the original translation when the confirm reply is yes", () => {
    let s = toMedListen();
    s = reducer(s, { type: "HEARD", text: "नहीं ली", englishTranscript: "Did not take", inputMethod: "voice" });
    expect(s.say.line).toBe("confirm_med_no");
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "HEARD_CONFIRM", text: "हाँ", englishTranscript: "Yes", inputMethod: "voice" });
    expect(s.answers[0].taken).toBe("no");
    expect(s.answers[0].englishTranscript).toBe("Did not take");
  });

  it("raises the urgent banner for a Hindi fall", () => {
    let s = toMedListen();
    s = reducer(s, { type: "HEARD", text: "मैं गिर गई", inputMethod: "voice" });
    expect(s.say.line).toBe("urgent");
    expect(s.urgent).toBe(true);
  });

  it("does not interrupt for 'blood pressure' in the translation", () => {
    let s = toMedListen();
    s = reducer(s, {
      type: "HEARD",
      text: "हाँ, BP की गोली ले ली",
      englishTranscript: "Yes, I took the blood pressure tablet",
      inputMethod: "voice",
    });
    expect(s.say.line).toBe("confirm_med_yes");
    expect(s.urgent).toBe(false);
  });
});

describe("client and server agree on the saved medicine answer", () => {
  const profile = { medicines: [{ id: "m1", name: "BP tablet" }] };

  function walk(text, englishTranscript, confirmText) {
    let s = reducer(initialState(), { type: "START", questions: buildQuestions(profile) });
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "HEARD", text, englishTranscript, inputMethod: "voice" });
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "HEARD_CONFIRM", text: confirmText, englishTranscript: null, inputMethod: "voice" });
    return s;
  }

  it("saves the yes the parent confirmed even when the translation reads as no", () => {
    const s = walk("हाँ, ले ली, भूली नहीं", "Yes, I took it, didn't forget", "जी हाँ");
    expect(s.answers[0].taken).toBe("yes");
    const turns = toTurns(s.answers);
    expect(turns[0].taken).toBe("yes");
    expect(extractTurns(turns, profile).medicines[0].taken).toBe("yes");
    // Without the confirmed value the server reads the same way as the client.
    const { taken, ...bare } = turns[0];
    expect(taken).toBe("yes");
    expect(extractTurns([bare], profile).medicines[0].taken).toBe("yes");
  });

  it("saves the no the parent confirmed", () => {
    const s = walk("नहीं ली", "Did not take", "हाँ");
    const turns = toTurns(s.answers);
    expect(turns[0].taken).toBe("no");
    expect(extractTurns(turns, profile).medicines[0].taken).toBe("no");
  });

  it("does not save an urgent flag the parent's phone did not show", () => {
    const s = walk("हाँ, BP की गोली ले ली", "Yes, I took the blood pressure tablet", "जी हाँ");
    expect(s.urgent).toBe(false);
    const record = extractTurns(toTurns(s.answers), profile);
    expect(record.urgent).toBe(false);
    expect(record.urgentWords).toEqual([]);
    expect(record.medicines[0].taken).toBe("yes");
  });
});
