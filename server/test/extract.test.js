import { describe, it, expect } from "vitest";
import {
  classifyYesNo, detectUrgent, detectMedical, detectPain,
  detectWentOut, detectAteWell, extractTurns,
} from "../src/lib/extract.js";
import { defaultProfile } from "../src/lib/seed.js";

describe("classifyYesNo", () => {
  it("understands English yes/no", () => {
    expect(classifyYesNo("Yes, took it after tea")).toBe("yes");
    expect(classifyYesNo("No, I forgot")).toBe("no");
    expect(classifyYesNo("not yet")).toBe("no");
  });

  it("understands Hindi/Hinglish yes/no", () => {
    expect(classifyYesNo("हाँ चाय के बाद ले ली")).toBe("yes");
    expect(classifyYesNo("नहीं, भूल गई")).toBe("no");
    expect(classifyYesNo("haan le li")).toBe("yes");
    expect(classifyYesNo("nahi, abhi nahi")).toBe("no");
  });

  it("marks empty or garbled answers unclear", () => {
    expect(classifyYesNo("")).toBe("unclear");
    expect(classifyYesNo("...")).toBe("unclear");
  });

  it("handles speech-recognition Devanagari forms", () => {
    expect(classifyYesNo("हाँ, मैंने ले ली।")).toBe("yes");
    expect(classifyYesNo("हां ले ली")).toBe("yes");
    expect(classifyYesNo("जी हाँ")).toBe("yes");
    expect(classifyYesNo("नहीं ली")).toBe("no");
    expect(classifyYesNo("नहीं, अभी नहीं")).toBe("no");
  });

  it("matches whole words only", () => {
    expect(classifyYesNo("मैंने खाना खाया")).not.toBe("no");
    expect(classifyYesNo("khana khaya")).not.toBe("no");
    expect(classifyYesNo("I know")).toBe("unclear");
  });

  it("reads polite refusals and tag questions", () => {
    expect(classifyYesNo("नहीं जी")).toBe("no");
    expect(classifyYesNo("ना जी")).toBe("no");
    expect(classifyYesNo("nahi ji")).toBe("no");
    expect(classifyYesNo("ले लिया ना")).toBe("yes");
  });

  it("does not count a tag ना right after a yes phrase as no", () => {
    for (const t of ["हाँ ना", "खा ली ना", "खा लिया ना", "हो गया ना", "haan na", "kha li na"]) {
      expect(classifyYesNo(t), t).toBe("yes");
    }
    expect(classifyYesNo("ना")).toBe("no");
    expect(classifyYesNo("nahi na")).toBe("no");
    expect(classifyYesNo("जी ना, नहीं ली")).toBe("no");
  });
});

describe("detectUrgent", () => {
  it("catches English and Hindi urgent words", () => {
    expect(detectUrgent("I fell in the bathroom")).toContain("fell");
    expect(detectUrgent("main gir gayi")).toContain("gir gayi");
    expect(detectUrgent("chest pain ho raha hai")).toContain("chest pain");
    expect(detectUrgent("कल रात गिरी थी")).toContain("गिर");
    expect(detectUrgent("There was blood on my hand")).toContain("blood");
  });

  it("ignores everyday phrases, like the client", () => {
    expect(detectUrgent("Yes, I took the blood pressure tablet")).toEqual([]);
    expect(detectUrgent("I checked my blood sugar")).toEqual([]);
    expect(detectUrgent("I had fallen asleep")).toEqual([]);
    expect(detectUrgent("There was rainfall today")).toEqual([]);
    expect(detectUrgent("My granddaughter, the girl, came over")).toEqual([]);
  });

  it("stays quiet on ordinary answers", () => {
    expect(detectUrgent("Yes, took it after tea")).toEqual([]);
  });

  it("catches common inflected English forms", () => {
    expect(detectUrgent("I keep falling")).toContain("falling");
    expect(detectUrgent("She falls often")).toContain("falls");
    expect(detectUrgent("I had fallen down")).toContain("fallen");
    expect(detectUrgent("She was hospitalised")).toContain("hospitalised");
    expect(detectUrgent("He was hospitalized last year")).toContain("hospitalized");
    expect(detectUrgent("breathlessness since morning")).toContain("breathlessness");
    expect(detectUrgent("I keep fainting")).toContain("fainting");
    expect(detectUrgent("My knee is bleeding")).toContain("bleeding");
    expect(detectUrgent("Some dizziness today")).toContain("dizziness");
  });

  it("keeps sleep phrases quiet with the new forms", () => {
    expect(detectUrgent("I kept falling asleep")).toEqual([]);
    expect(detectUrgent("She falls asleep early")).toEqual([]);
  });
});

describe("detectMedical", () => {
  it("catches dosage questions in English and Hindi", () => {
    expect(detectMedical("Can I take two tablets?")).toBe(true);
    expect(detectMedical("kitni goli loon?")).toBe(true);
  });
});

describe("detectPain", () => {
  it("finds the body part", () => {
    expect(detectPain("My knee was hurting")).toEqual({ pain: true, bodyPart: "knee" });
    expect(detectPain("ghutne mein dard hai")).toEqual({ pain: true, bodyPart: "ghutne" });
    expect(detectPain("Nothing else, all fine")).toEqual({ pain: false, bodyPart: null });
  });
});

describe("detectWentOut", () => {
  it("handles going out vs staying home", () => {
    expect(detectWentOut("Yes, went to the temple")).toBe(true);
    expect(detectWentOut("mandir gayi thi")).toBe(true);
    expect(detectWentOut("No, stayed home all day")).toBe(false);
    expect(detectWentOut("ghar par hi thi")).toBe(false);
  });

  it("treats negated outings as stayed in", () => {
    expect(detectWentOut("nahi gayi")).toBe(false);
    expect(detectWentOut("didn't go anywhere")).toBe(false);
    expect(detectWentOut("did not go out")).toBe(false);
  });

  it("returns null when there is no answer", () => {
    expect(detectWentOut("")).toBeNull();
  });
});

describe("detectAteWell", () => {
  it("spots poor appetite in English and Hindi", () => {
    expect(detectAteWell("Just a little rice, not hungry")).toBe(false);
    expect(detectAteWell("bhookh nahi, sirf chai pi")).toBe(false);
    expect(detectAteWell("Had rice and dal")).toBe(true);
  });
});

describe("extractTurns", () => {
  function turn(questionId, transcript, extra = {}) {
    return { questionId, prompt: "?", transcript, englishTranscript: transcript, inputMethod: "voice", retries: 0, replySeconds: 4, ...extra };
  }

  it("builds a full record like the spec example", () => {
    const turns = [
      turn("ask_med", "Yes, took it after tea", { medicineId: "m1", medicineName: "BP tablet" }),
      turn("ask_meal", "Just a little rice, not hungry"),
      turn("ask_outing", "No, stayed home all day"),
      turn("ask_anything", "My knee was hurting"),
    ];
    const record = extractTurns(turns, defaultProfile());
    expect(record.medicines).toEqual([{ id: "m1", name: "BP tablet", taken: "yes" }]);
    expect(record.meal).toBe("a little rice, not hungry");
    expect(record.ateWell).toBe(false);
    expect(record.wentOut).toBe(false);
    expect(record.pain).toEqual([{ bodyPart: "knee", words: "My knee was hurting" }]);
    expect(record.urgent).toBe(false);
    expect(record.medicalQuestion).toBe(false);
    expect(record.replySecondsAvg).toBe(4);
  });

  it("flags urgent words and medical questions anywhere", () => {
    const turns = [
      turn("ask_med", "Yes", { medicineId: "m1" }),
      turn("ask_outing", "I fell near the door"),
      turn("ask_anything", "Can I take two tablets?"),
    ];
    const record = extractTurns(turns, defaultProfile());
    expect(record.urgent).toBe(true);
    expect(record.urgentWords).toContain("fell");
    // A fall dominates the outing answer: no outing guess.
    expect(record.wentOut).toBeNull();
    expect(record.medicalQuestion).toBe(true);
  });

  it("reads a Devanagari medicine answer from the browser path", () => {
    const record = extractTurns(
      [turn("ask_med", "हाँ ले ली", { medicineId: "m1" })],
      defaultProfile()
    );
    expect(record.medicines[0].taken).toBe("yes");
  });

  it("reads the native transcript first when the translation is unclear", () => {
    const record = extractTurns(
      [turn("ask_med", "नहीं ली", { medicineId: "m1", englishTranscript: "the morning one" })],
      defaultProfile()
    );
    expect(record.medicines[0].taken).toBe("no");
  });

  it("reads the native transcript before the translation, like the client", () => {
    const record = extractTurns(
      [turn("ask_med", "हाँ, ले ली, भूली नहीं", { medicineId: "m1", englishTranscript: "No, I did not forget" })],
      defaultProfile()
    );
    expect(record.medicines[0].taken).toBe("yes");
  });

  it("saves the medicine answer the parent confirmed", () => {
    const record = extractTurns(
      [
        turn("ask_med", "Yes", { medicineId: "m1", taken: "no" }),
        turn("ask_med", "No", { medicineId: "m2", taken: "unclear" }),
        turn("ask_med", "Yes", { medicineId: "m1", taken: "maybe" }),
      ],
      defaultProfile()
    );
    expect(record.medicines.map((m) => m.taken)).toEqual(["no", "unclear", "yes"]);
  });

  it("does not flag urgent for 'blood pressure' in a medicine translation", () => {
    const record = extractTurns(
      [turn("ask_med", "हाँ, BP की गोली ले ली", { medicineId: "m1", englishTranscript: "Yes, I took the blood pressure tablet" })],
      defaultProfile()
    );
    expect(record.urgent).toBe(false);
    expect(record.urgentWords).toEqual([]);
    expect(record.medicines[0].taken).toBe("yes");
  });

  it("flags urgent from the native transcript even if the translation misses it", () => {
    const record = extractTurns(
      [turn("ask_outing", "मैं गिर गई", { englishTranscript: "I went down" })],
      defaultProfile()
    );
    expect(record.urgent).toBe(true);
    expect(record.urgentWords).toContain("गिर");
    expect(record.wentOut).toBeNull();
  });

  it("flags 'I keep falling' in the saved record", () => {
    const record = extractTurns(
      [turn("ask_anything", "मैं बार बार", { englishTranscript: "I keep falling" })],
      defaultProfile()
    );
    expect(record.urgent).toBe(true);
    expect(record.urgentWords).toContain("falling");
  });

  it("leaves unknowns null instead of guessing", () => {
    const record = extractTurns([turn("ask_meal", ""), turn("ask_outing", "")], defaultProfile());
    expect(record.meal).toBeNull();
    expect(record.ateWell).toBeNull();
    expect(record.wentOut).toBeNull();
    expect(record.mood).toBeNull();
  });
});
