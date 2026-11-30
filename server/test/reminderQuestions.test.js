import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-remq-"));
process.env.DATA_DIR = tmp;
process.env.SARVAM_API_KEY = "";

const {
  templateQuestions,
  cleanQuestion,
  needsQuestions,
  generateForReminders,
  ensureReminderQuestions,
} = await import("../src/lib/reminderQuestions.js");
const { setSarvamFetch } = await import("../src/lib/sarvam.js");
const { copyProblems } = await import("../src/lib/safeCopy.js");
const { writeDbAtomic, readDb } = await import("../src/lib/store.js");
const { config } = await import("../src/config.js");

const TYPES = ["medicine", "water", "meal", "walk", "exercise", "sugar_check", "bp_check", "appointment", "call", "custom"];

const reminder = (over = {}) => ({
  id: "r1",
  type: "walk",
  label: "Evening walk",
  times: ["18:00"],
  days: [0, 1, 2, 3, 4, 5, 6],
  ...over,
});

beforeEach(async () => {
  config.sarvamApiKey = "";
  setSarvamFetch(async () => {
    throw new Error("network should not be touched without a key");
  });
});

describe("reminder question templates", () => {
  it("covers every type in en-IN and hi-IN with safe, short questions", () => {
    for (const type of TYPES) {
      for (const lang of ["en-IN", "hi-IN"]) {
        const qs = templateQuestions(reminder({ type }), lang);
        expect(qs.length).toBeGreaterThanOrEqual(3);
        expect(qs.length).toBeLessThanOrEqual(4);
        expect(qs.map((q) => q.id)).toEqual(qs.map((_, i) => `q${i + 1}`));
        for (const q of qs) {
          expect(q.by).toBe("template");
          expect(q.lang).toBe(lang);
          expect(copyProblems(q.text, lang)).toEqual([]);
          expect(cleanQuestion(q.text, lang)).toBe(q.text);
        }
      }
    }
  });

  it("falls back to English text, tagged en-IN, for other languages", () => {
    const qs = templateQuestions(reminder(), "ta-IN");
    expect(qs.length).toBeGreaterThanOrEqual(3);
    expect(qs.every((q) => q.lang === "en-IN" && q.by === "template")).toBe(true);
  });
});

describe("cleanQuestion", () => {
  it("rejects non-questions, doses, disease names and wrong scripts", () => {
    expect(cleanQuestion("Did you go for your walk?", "en-IN")).toBe("Did you go for your walk?");
    expect(cleanQuestion("You went for a walk", "en-IN")).toBeNull();
    expect(cleanQuestion("Are you feeling depressed today?", "en-IN")).toBeNull();
    expect(cleanQuestion("Did you take 2 tablets today?", "en-IN")).toBeNull();
    expect(cleanQuestion("Did you take your double dose today?", "en-IN")).toBeNull();
    expect(cleanQuestion("இன்று நடந்தீர்களா?", "hi-IN")).toBeNull();
    expect(cleanQuestion("x".repeat(200) + "?", "en-IN")).toBeNull();
    expect(cleanQuestion(null, "en-IN")).toBeNull();
  });
});

describe("needsQuestions", () => {
  const old = [reminder()];
  it("flags added and changed reminders only", () => {
    expect(needsQuestions([reminder(), reminder({ id: "r2", type: "water", label: "Drink water" })], old, false)).toHaveLength(1);
    expect(needsQuestions([reminder()], old, false)).toHaveLength(0);
    expect(needsQuestions([reminder({ label: "Morning walk" })], old, false)).toHaveLength(1);
    expect(needsQuestions([reminder({ note: "after food" })], old, false)).toHaveLength(1);
    expect(needsQuestions([reminder()], old, true)).toHaveLength(1);
  });
});

describe("generateForReminders", () => {
  it("uses sarvam lines when they validate, templates for the rest", async () => {
    config.sarvamApiKey = "test-key";
    const payload = {
      questions: {
        r1: [
          "Did you go for your walk today?",
          "How did your legs feel after the walk?",
          "Did someone go with you today?",
          "Are you feeling depressed today?",
        ],
      },
    };
    setSarvamFetch(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(payload) } }] }),
    }));
    const out = await generateForReminders([reminder()], { language: "en-IN" });
    // 3 valid + 1 disease line dropped -> 3 sarvam lines kept.
    expect(out.r1).toHaveLength(3);
    expect(out.r1.every((q) => q.by === "sarvam")).toBe(true);
    expect(out.r1.every((q) => q.lang === "en-IN")).toBe(true);
  });

  it("falls back to templates when sarvam fails or answers badly", async () => {
    setSarvamFetch(async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: "not json" } }] }) }));
    const bad = await generateForReminders([reminder()], { language: "en-IN" });
    expect(bad.r1.every((q) => q.by === "template")).toBe(true);

    const { SarvamError } = await import("../src/lib/sarvam.js");
    setSarvamFetch(async () => {
      throw new SarvamError("KEY_NOT_SET", "no key");
    });
    const noKey = await generateForReminders([reminder()], { language: "en-IN" });
    expect(noKey.r1.every((q) => q.by === "template")).toBe(true);
  });
});

describe("ensureReminderQuestions", () => {
  const dbWith = (reminders, language = "en-IN") => ({
    family: { phone: "+910000000000", verified: true },
    link: { code: null, expiresAt: null, linkedAt: null },
    state: { onboarded: true, linked: true, demo: false },
    profile: {
      parentName: "Sarojini",
      parentCallName: "Maa",
      childName: "Rahul",
      childPhone: "+910000000000",
      language,
      checkinTime: "08:00",
      medicines: [],
      reminders,
    },
    checkins: [],
    reminderLog: [],
  });

  it("writes template questions for a new reminder without a key", async () => {
    await writeDbAtomic(dbWith([reminder()]));
    await ensureReminderQuestions({
      oldProfile: { language: "en-IN", reminders: [] },
      newProfile: { language: "en-IN", reminders: [reminder()] },
    });
    const db = await readDb();
    const qs = db.profile.reminders[0].questions;
    expect(qs.length).toBeGreaterThanOrEqual(3);
    expect(qs.every((q) => q.by === "template")).toBe(true);
    expect(db.profile.reminders[0].label).toBe("Evening walk");
  });

  it("leaves unchanged reminders alone and regenerates on language change", async () => {
    await writeDbAtomic(dbWith([reminder()]));
    await ensureReminderQuestions({
      oldProfile: { language: "en-IN", reminders: [] },
      newProfile: { language: "en-IN", reminders: [reminder()] },
    });
    const first = (await readDb()).profile.reminders[0].questions;
    await ensureReminderQuestions({
      oldProfile: { language: "en-IN", reminders: [{ ...reminder(), questions: first }] },
      newProfile: { language: "en-IN", reminders: [{ ...reminder(), questions: first }] },
    });
    expect((await readDb()).profile.reminders[0].questions).toEqual(first);
    await ensureReminderQuestions({
      oldProfile: { language: "en-IN", reminders: [{ ...reminder(), questions: first }] },
      newProfile: { language: "hi-IN", reminders: [{ ...reminder(), questions: first }] },
    });
    const regen = (await readDb()).profile.reminders[0].questions;
    expect(regen.every((q) => q.lang === "hi-IN")).toBe(true);
  });
});
