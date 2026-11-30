import { describe, it, expect } from "vitest";
import { classifyReminderReply, REMINDER_WORDS } from "../../web/src/checkin/reminderReply.js";
import { LINES } from "../../web/src/i18n/lines.js";

// First-draft word lists: native review is still needed (README, Known limits).
const SAYS = {
  "en-IN": ["done", "later"],
  "hi-IN": ["हो गया", "बाद में"],
  "bn-IN": ["হয়ে গেছে", "একটু পরে"],
  "ta-IN": ["முடிந்தது", "பிறகு"],
  "te-IN": ["అయింది", "తర్వాత"],
  "kn-IN": ["ಆಯಿತು", "ನಂತರ"],
  "ml-IN": ["കഴിഞ്ഞു", "പിന്നീട്"],
  "mr-IN": ["झाले", "नंतर"],
  "gu-IN": ["થઈ ગયું", "પછી"],
  "pa-IN": ["ਹੋ ਗਿਆ", "ਬਾਅਦ ਵਿੱਚ"],
  "od-IN": ["ହୋଇଗଲା", "ପରେ"],
};

describe("saying done or later to a reminder", () => {
  for (const [lang, [done, later]] of Object.entries(SAYS)) {
    it(lang, () => {
      const lines = LINES[lang];
      expect(classifyReminderReply(done, lines, lang)).toBe("done");
      expect(classifyReminderReply(later, lines, lang)).toBe("later");
      expect(classifyReminderReply(`${done}!`, lines, lang)).toBe("done");
      expect(classifyReminderReply("", lines, lang)).toBe("unclear");
      expect(REMINDER_WORDS[lang].done.length).toBeGreaterThan(5);
    });
  }

  it("understands the romanised words and the line's own button words", () => {
    expect(classifyReminderReply("ho gaya", {}, "hi-IN")).toBe("done");
    expect(classifyReminderReply("baad mein", {}, "hi-IN")).toBe("later");
    expect(classifyReminderReply("abhi nahi", {}, "hi-IN")).toBe("later");
    expect(classifyReminderReply("not done, later", {}, "en-IN")).toBe("later");
    for (const lang of Object.keys(SAYS)) {
      expect(classifyReminderReply(LINES[lang].ui_reminder_done, LINES[lang], lang)).toBe("done");
      expect(classifyReminderReply(LINES[lang].ui_reminder_later, LINES[lang], lang)).toBe("later");
    }
  });

  it("falls back to yes and no, and says unclear for noise", () => {
    expect(classifyReminderReply("yes", {}, "en-IN")).toBe("done");
    expect(classifyReminderReply("hmm what", {}, "en-IN")).toBe("unclear");
  });
});