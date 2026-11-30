import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-weekly-"));
process.env.DATA_DIR = tmp;
process.env.SARVAM_API_KEY = "";

const {
  isoWeekKey,
  buildWeeklyInput,
  fallbackNote,
  validateNote,
} = await import("../src/lib/weekly.js");
const { createApp } = await import("../src/index.js");
const { writeDbAtomic, updateDb } = await import("../src/lib/store.js");

function sentencesOf(t) {
  return String(t).split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean);
}

describe("weekly input builder", () => {
  const checkin = (date, over = {}) => ({
    id: `c_${date}`,
    date,
    startedAt: `${date}T08:00:00+05:30`,
    completedAt: `${date}T08:02:00+05:30`,
    language: "hi-IN",
    signals: {
      mood: 1,
      emotions: { lonely: 0.9, sad: 0.2 },
      sleepPoor: 0.9,
      quote: { about: "sleep", text: "I could not sleep at night" },
    },
    features: { wordsPerAnswer: 8 },
    turns: [{ questionId: "ask_meal", transcript: "secret words", englishTranscript: "secret words", inputMethod: "typed" }],
    record: {},
    ...over,
  });

  it("keeps one ISO week per key and never includes transcripts", () => {
    const mon = isoWeekKey(new Date("2026-11-30T01:00:00Z")); // Monday IST
    const sun = isoWeekKey(new Date("2026-12-06T18:00:00Z")); // Sunday IST
    expect(mon).toMatch(/^\d{4}-W\d{2}$/);
    expect(sun).toBe(mon);
    expect(isoWeekKey(new Date("2026-12-07T01:00:00Z"))).not.toBe(mon);
  });

  it("builds from numbers and already-shown quotes only", () => {
    const input = buildWeeklyInput({
      profile: { parentCallName: "Maa", reminders: [{ id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6] }] },
      checkins: [checkin("2026-11-30"), checkin("2026-12-01")],
      reminderLog: [],
      now: new Date("2026-12-02T05:00:00Z"),
    });
    const dumped = JSON.stringify(input);
    expect(dumped).not.toContain("secret words");
    expect(dumped).not.toContain("transcript");
    expect(input.quotes).toEqual(["I could not sleep at night"]);
    expect(input.checkinDays).toBe(2);
    expect(input.lonelyDays).toBe(2);
    expect(input.poorSleepDays).toBe(2);
  });
});

describe("fallback note and validator", () => {
  const input = {
    week: "2026-W48",
    name: "Maa",
    checkinDays: 5,
    avgMood: 1.2,
    lowDays: 3,
    lonelyDays: 4,
    poorSleepDays: 2,
    avgWords: 8,
    alertLines: ["Maa sounded low on 3 of the last 5 check-ins."],
    reminderLines: ["Evening walk skipped on 4 of the last 7 days."],
    askedQuestions: ["ask_meal", "ask_outing"],
    quotes: ["I could not sleep at night"],
  };

  it("writes 3-4 plain sentences from the numbers", () => {
    const note = fallbackNote(input);
    const n = sentencesOf(note).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(4);
    expect(validateNote(note, input)).toBe(note);
  });

  it("rejects diagnoses, doses, markdown and invented quotes", () => {
    expect(validateNote("Maa seems depressed this week. Things are bad.", input)).toBeNull();
    expect(validateNote("Maa took 2 tablets extra today. Otherwise fine.", input)).toBeNull();
    expect(validateNote("**Note:** Maa is fine. All good here.", input)).toBeNull();
    expect(validateNote("Just one sentence here.", input)).toBeNull();
    expect(validateNote('Maa said "I want to run away forever" loudly. It was hard. Things continue.', input)).toBeNull();
    expect(validateNote('Maa said "I could not sleep at night" again. Sleep was poor on 2 nights. Worth a gentle conversation.', input)).not.toBeNull();
  });
});

describe("GET /api/weekly", () => {
  let server;
  let base;
  beforeAll(async () => {
    await writeDbAtomic({
      family: { phone: "+910000000000", verified: true },
      link: { code: null, expiresAt: null, linkedAt: null },
      state: { onboarded: true, linked: true, demo: false },
      profile: {
        parentName: "Sarojini",
        parentCallName: "Maa",
        childName: "Rahul",
        childPhone: "+910000000000",
        language: "en-IN",
        checkinTime: "08:00",
        medicines: [{ id: "m1", name: "BP tablet", time: "08:00" }],
        reminders: [],
      },
      checkins: [],
      reminderLog: [],
    });
    await new Promise((resolve) => {
      server = createApp().listen(0, () => resolve());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((resolve) => server.close(() => resolve()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  const get = async (q = "") => {
    const res = await fetch(`${base}/api/weekly${q}`);
    return { status: res.status, body: await res.json() };
  };

  it("writes no note when there were no check-ins in the last 7 days", async () => {
    const empty = await get();
    expect(empty.status).toBe(200);
    expect(empty.body.note).toBeNull();
  });

  it("returns a rules note with no key, then serves it from cache", async () => {
    // Seed today and yesterday so the check-in falls inside the note's window
    // whichever day the test runs on.
    const ist = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(ms));
    const visit = (date) => ({ id: `c_${date}`, date, startedAt: `${date}T08:00:00+05:30`, completedAt: `${date}T08:02:00+05:30`, language: "en-IN", signals: { mood: 3 }, answers: [] });
    await updateDb((db) => ({ ...db, checkins: [visit(ist(Date.now() - 86400000)), visit(ist(Date.now()))] }));
    const first = await get();
    expect(first.status).toBe(200);
    expect(first.body.week).toMatch(/^\d{4}-W\d{2}$/);
    expect(first.body.by).toBe("rules");
    expect(first.body.cached).toBe(false);
    expect(sentencesOf(first.body.note).length).toBeGreaterThanOrEqual(2);
    const second = await get();
    expect(second.body.cached).toBe(true);
    expect(second.body.note).toBe(first.body.note);
    const fresh = await get("?refresh=1");
    expect(fresh.body.cached).toBe(false);
    expect(typeof fresh.body.note).toBe("string");
  });
});
