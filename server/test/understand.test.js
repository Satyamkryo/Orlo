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

// One yes, one no and one fall per language. Native script plus a romanised
// form where people commonly type or say it that way.
const PER_LANGUAGE = {
  "bn-IN": { yes: ["হ্যাঁ, খেয়েছি", "kheyechi"], no: ["না, খাইনি", "khaini"], fell: ["আমি পড়ে গেছি", "ami pore gechi"] },
  "ta-IN": { yes: ["ஆமாம், எடுத்தேன்", "aam eduthen"], no: ["இல்லை", "illai"], fell: ["நான் கீழே விழுந்துட்டேன்", "naan vizhunden"] },
  "te-IN": { yes: ["అవును", "avunu"], no: ["లేదు", "ledu"], fell: ["నేను పడిపోయాను", "nenu padipoyanu"] },
  "kn-IN": { yes: ["ಹೌದು", "houdu"], no: ["ಇಲ್ಲ", "illa"], fell: ["ನಾನು ಬಿದ್ದೆ", "naanu bidde"] },
  "ml-IN": { yes: ["അതെ", "athe"], no: ["ഇല്ല", "illa"], fell: ["ഞാൻ വീണു", "njan veenu"] },
  "mr-IN": { yes: ["हो, घेतलं", "ho ghetla"], no: ["नाही", "nahi ghetla"], fell: ["मी घसरून पडले", "mi ghasrun padle"] },
  "gu-IN": { yes: ["હા", "haji"], no: ["ના", "nathi"], fell: ["હું પડી ગઈ", "hu padi gai"] },
  "pa-IN": { yes: ["ਹਾਂ ਜੀ", "haan ji"], no: ["ਨਹੀਂ", "nahin"], fell: ["ਮੈਂ ਡਿੱਗ ਪਈ", "main digg pai"] },
  "od-IN": { yes: ["ହଁ", "khaichi"], no: ["ନାହିଁ", "khaini"], fell: ["ମୁଁ ପଡ଼ିଗଲି", "mun padigali"] },
};

describe("every language understands yes, no and a fall", () => {
  for (const [lang, c] of Object.entries(PER_LANGUAGE)) {
    it(`${lang}: yes and no`, () => {
      for (const t of c.yes) expect(classifyYesNo(t), `${lang} yes: ${t}`).toBe("yes");
      for (const t of c.no) expect(classifyYesNo(t), `${lang} no: ${t}`).toBe("no");
    });

    it(`${lang}: "I fell" raises the urgent flag on the client and the server`, () => {
      for (const t of c.fell) {
        expect(detectUrgent(t).length, `client ${t}`).toBeGreaterThan(0);
        const record = extractTurns(
          [{ questionId: "ask_anything", prompt: "?", transcript: t, inputMethod: "voice", retries: 0, replySeconds: 3 }],
          { medicines: [] }
        );
        expect(record.urgent, `server ${t}`).toBe(true);
      }
    });

    it(`${lang}: a fall in the answer switches the check-in to the urgent step`, () => {
      let s = reducer(initialState(), { type: "START", questions: buildQuestions({ medicines: [] }) });
      s = reducer(s, { type: "SPOKEN" });
      s = reducer(s, { type: "SPOKEN" });
      s = reducer(s, { type: "HEARD", text: c.fell[0], inputMethod: "voice" });
      expect(s.say.line).toBe("urgent");
      expect(s.urgent).toBe(true);
    });
  }
});

describe("other languages stay quiet on everyday answers", () => {
  it("does not raise the banner for ordinary words that look like falls or blood", () => {
    const quiet = [
      "ഞാൻ വീണ്ടും മരുന്ന് കഴിച്ചു", // "again", must not read as വീണു
      "मी बाहेर पडलो आणि मंदिरात गेलो", // "stepped out"
      "ರಕ್ತದೊತ್ತಡದ ಮಾತ್ರೆ ತೆಗೆದುಕೊಂಡೆ", // blood pressure tablet
      "রক্তচাপের ওষুধ খেয়েছি",
      "రక్తంలో చక్కెర చూసుకున్నాను", // blood sugar
      "ਖੂਨ ਦਾ ਦਬਾਅ ਦੀ ਗੋਲੀ ਲੈ ਲਈ",
      "હું ચક્કર મારવા ગઈ હતી", // went for a walk
      "ਮੈਂ ਸਾਹਮਣੇ ਵਾਲੇ ਘਰ ਗਈ",
    ];
    for (const t of quiet) expect(detectUrgent(t), t).toEqual([]);
  });

  it("reads the same on the server", () => {
    const record = extractTurns(
      [{ questionId: "ask_anything", prompt: "?", transcript: "ಇಂದು ಮಾತ್ರೆ ತೆಗೆದುಕೊಂಡೆ", inputMethod: "voice", retries: 0 }],
      { medicines: [] }
    );
    expect(record.urgent).toBe(false);
  });
});

describe("server word lists for the other languages", () => {
  const turn = (questionId, transcript) => ({ questionId, prompt: "?", transcript, inputMethod: "voice", retries: 0 });
  const rec = (questionId, transcript) => extractTurns([turn(questionId, transcript)], { medicines: [] });

  it("finds pain and the body part", () => {
    expect(rec("ask_anything", "முழங்கால் வலி").pain[0].bodyPart).toBe("முழங்கால்");
    expect(rec("ask_anything", "ગોઠણ દુખાવો").pain).toHaveLength(1);
    expect(rec("ask_anything", "ਮੇਰੇ ਗੋਡੇ ਵਿੱਚ ਦਰਦ ਹੈ").pain[0].bodyPart).toBe("ਗੋਡੇ");
    expect(rec("ask_anything", "ମୋ ଆଣ୍ଠୁରେ ଯନ୍ତ୍ରଣା").pain[0].bodyPart).toBe("ଆଣ୍ଠୁ");
  });

  it("reads a poor meal, staying in and low mood", () => {
    expect(rec("ask_meal", "பசி இல்லை").ateWell).toBe(false);
    expect(rec("ask_outing", "ਮੈਂ ਬਾਹਰ ਨਹੀਂ ਗਈ").wentOut).toBe(false);
    expect(rec("ask_outing", "मी मंदिरात गेले").wentOut).toBe(true);
    expect(rec("ask_outing", "ನಾನು ಹೊರಗೆ ಹೋಗಿಲ್ಲ").wentOut).toBe(false);
    expect(rec("ask_anything", "ਮੈਂ ਉਦਾਸ ਹਾਂ").mood).toBe("low");
  });

  it("flags a medical question", () => {
    expect(detectMedical("எடுத்துக்கொள்ளலாமா இரண்டு மாத்திரை")).toBe(true);
    expect(detectMedical("दोन गोळ्या घेऊ का")).toBe(true);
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

describe("urgent answers in the check-in reducer", () => {
  const profile = { medicines: [{ id: "m1", name: "BP tablet" }] };

  function toConfirm() {
    let s = reducer(initialState(), { type: "START", questions: buildQuestions(profile) });
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "SPOKEN" });
    s = reducer(s, { type: "HEARD", text: "Yes, took it", inputMethod: "voice" });
    s = reducer(s, { type: "SPOKEN" });
    expect(s.phase).toBe("listenConfirm");
    return s;
  }

  it("keeps the urgent reply when it comes during the confirm step", () => {
    let s = reducer(toConfirm(), { type: "HEARD_CONFIRM", text: "No, I fell", inputMethod: "voice" });
    expect(s.say.line).toBe("urgent");
    expect(s.urgent).toBe(true);
    // The saved check-in must carry the urgent words, or the family never hears.
    expect(s.answers).toHaveLength(1);
    expect(s.answers[0].transcript).toBe("No, I fell");
    expect(s.answers[0].taken).toBe("unclear");
    const record = extractTurns(toTurns(s.answers), profile);
    expect(record.urgent).toBe(true);
    expect(record.medicines[0].taken).toBe("unclear");
  });

  it("continues to the next question after the urgent step, also while Orlo is still speaking", () => {
    const heard = reducer(toConfirm(), { type: "HEARD_CONFIRM", text: "I fell", inputMethod: "voice" });
    expect(heard.phase).toBe("speak");
    const whileSpeaking = reducer(heard, { type: "CONTINUE" });
    expect(whileSpeaking.say.line).toBe("ask_meal");

    const afterSpeech = reducer(reducer(heard, { type: "SPOKEN" }), { type: "CONTINUE" });
    expect(afterSpeech.phase).toBe("speak");
    expect(afterSpeech.say.line).toBe("ask_meal");
    // Urgent stays flagged for the rest of the check-in.
    expect(afterSpeech.urgent).toBe(true);
  });

  it("ignores CONTINUE when nothing urgent happened", () => {
    const s = toConfirm();
    expect(reducer(s, { type: "CONTINUE" })).toBe(s);
  });
});
