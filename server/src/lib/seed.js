// Seed: 30 days of fixed demo data ending yesterday (spec 2.12).
// Deterministic: mulberry32 with a fixed seed. Alert-driving facts are fixed,
// PRNG only adds small variations (meal text, seconds).

import { buildSummary } from "./summary.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function kolkataDateString(d) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(d);
}

export function defaultProfile() {
  return {
    parentName: "Sarojini",
    parentCallName: "Maa",
    childName: "Rahul",
    childPhone: "+910000000000",
    relationship: "mother",
    situations: ["old_age", "lives_alone", "blood_pressure"],
    language: "hi-IN",
    checkinTime: "08:00",
    medicines: [
      { id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" },
      { id: "m2", name: "Sugar tablet", dose: "1 tablet", time: "20:00" },
    ],
  };
}

// First-start state: not onboarded, not linked, no check-ins. Never auto-seeded.
export function buildEmptyDb() {
  return {
    family: { phone: null, verified: false },
    link: { code: null, expiresAt: null, linkedAt: null },
    state: { onboarded: false, linked: false, demo: false },
    profile: {
      parentName: "",
      parentCallName: "",
      childName: "",
      childPhone: "",
      relationship: null,
      situations: [],
      language: "hi-IN",
      checkinTime: "08:00",
      medicines: [],
    },
    checkins: [],
  };
}

const MEALS_GOOD = ["rice and dal", "roti and sabzi", "khichdi", "rice, dal and vegetables"];
const MEALS_POOR = ["a little rice", "only tea", "nothing much"];
const OUTINGS = ["Went to the temple", "Went to the market", "Met the neighbour", "Went for a short walk"];

// Summary lives in lib/summary.js so real check-ins reuse the exact same builder.
export const buildSeedSummary = buildSummary;

// Fixed alert-driving sets (0-indexed over the 30 days, 0 = oldest, 29 = yesterday)
const PAIN_DAYS = new Set([4, 10, 23, 24, 26, 27, 29]); // 2 early + 5 of last 7
const ATE_POOR_DAYS = new Set([24, 26, 28]); // 3 of last 7
const WENT_OUT_FALSE_EXTRA = new Set([3, 11, 18]); // a few false days early for realism
const MED_MISS_DAY = 14; // day 15 (1-indexed): BP tablet missed

export function buildSeedDb(now = new Date()) {
  const profile = defaultProfile();
  const rand = mulberry32(20261128);
  const checkins = [];

  for (let i = 0; i < 30; i++) {
    const dayDate = new Date(now.getTime() - (30 - i) * 86400000);
    const date = kolkataDateString(dayDate);

    const pain = PAIN_DAYS.has(i);
    const atePoor = ATE_POOR_DAYS.has(i);
    const inLast7 = i >= 23;
    const wentOut = inLast7 ? false : !WENT_OUT_FALSE_EXTRA.has(i);
    const metPeople = wentOut;
    const meal = atePoor
      ? MEALS_POOR[Math.floor(rand() * MEALS_POOR.length)]
      : MEALS_GOOD[Math.floor(rand() * MEALS_GOOD.length)];

    const replySecondsAvg =
      i >= 27
        ? 12 + rand() * 4 // 12–16 on last 3
        : 35 + rand() * 10; // 35–45 for days 1–27

    const bpTaken = i === MED_MISS_DAY ? "no" : "yes";
    const record = {
      medicines: [
        { id: "m1", name: "BP tablet", taken: bpTaken },
        { id: "m2", name: "Sugar tablet", taken: "yes" },
      ],
      meal,
      ateWell: !atePoor,
      wentOut,
      metPeople,
      pain: pain ? [{ bodyPart: "knee", words: "my knee was hurting" }] : [],
      mood: pain || atePoor ? "low" : "ok",
      urgent: false,
      urgentWords: [],
      medicalQuestion: false,
      replySecondsAvg: Math.round(replySecondsAvg * 10) / 10,
    };

    const suffix = Math.floor(rand() * 0xffff)
      .toString(16)
      .padStart(4, "0");
    const startMin = 2 + Math.floor(rand() * 6);
    const startSec = 11 + Math.floor(rand() * 40);
    const pad = (n) => String(n).padStart(2, "0");

    const outingTranscript = wentOut
      ? OUTINGS[Math.floor(rand() * OUTINGS.length)]
      : "No, stayed home all day";
    const anythingTranscript = pain ? "My knee was hurting" : "Nothing else, all fine";
    const mealTranscript = atePoor ? `Just ${meal}, not hungry` : `Had ${meal}`;

    const perTurn = Math.round((replySecondsAvg / 5) * 10) / 10;
    const turns = [
      {
        questionId: "ask_med",
        medicineId: "m1",
        prompt: "Did you take your BP tablet today?",
        transcript: bpTaken === "yes" ? "Yes, took it after tea" : "No, I forgot",
        englishTranscript: bpTaken === "yes" ? "Yes, took it after tea" : "No, I forgot",
        inputMethod: "voice",
        retries: 0,
        replySeconds: perTurn,
      },
      {
        questionId: "ask_med",
        medicineId: "m2",
        prompt: "Did you take your Sugar tablet today?",
        transcript: "Yes, took it",
        englishTranscript: "Yes, took it",
        inputMethod: "voice",
        retries: 0,
        replySeconds: perTurn,
      },
      {
        questionId: "ask_meal",
        prompt: "What did you eat last night?",
        transcript: mealTranscript,
        englishTranscript: mealTranscript,
        inputMethod: "voice",
        retries: 0,
        replySeconds: perTurn,
      },
      {
        questionId: "ask_outing",
        prompt: "Did you go out or meet anyone yesterday?",
        transcript: outingTranscript,
        englishTranscript: outingTranscript,
        inputMethod: "voice",
        retries: 0,
        replySeconds: perTurn,
      },
      {
        questionId: "ask_anything",
        prompt: "Is there anything else you want to tell me?",
        transcript: anythingTranscript,
        englishTranscript: anythingTranscript,
        inputMethod: "voice",
        retries: 0,
        replySeconds: perTurn,
      },
    ];

    checkins.push({
      id: `c_${date.replaceAll("-", "")}_${suffix}`,
      date,
      startedAt: `${date}T08:${pad(startMin)}:${pad(startSec)}+05:30`,
      completedAt: `${date}T08:${pad(startMin + 2)}:${pad(startSec)}+05:30`,
      language: "hi-IN",
      speechProvider: "browser",
      isDemo: true,
      turns,
      record,
      summary: buildSeedSummary(record, profile),
    });
  }

  // Sort oldest first for storage
  checkins.sort((a, b) => (a.date < b.date ? -1 : 1));
  return { profile, checkins };
}
