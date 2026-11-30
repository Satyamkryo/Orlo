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

export function defaultProfile(now = new Date()) {
  const since = kolkataDateString(now);
  return {
    parentName: "Sarojini",
    parentCallName: "Maa",
    childName: "Rahul",
    childPhone: "+910000000000",
    parentPhone: null,
    relationship: "mother",
    situations: ["old_age", "lives_alone", "blood_pressure"],
    language: "hi-IN",
    checkinTime: "08:00",
    familyUpdateTime: "20:00",
    medicines: [
      { id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" },
      { id: "m2", name: "Sugar tablet", dose: "1 tablet", time: "20:00" },
    ],
    // Medicines are reminders too; the walk is the demo of a reminder that is not a medicine.
    reminders: [
      { id: "r1", type: "medicine", label: "BP tablet", times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], note: "1 tablet", medicineId: "m1", since },
      { id: "r2", type: "medicine", label: "Sugar tablet", times: ["20:00"], days: [0, 1, 2, 3, 4, 5, 6], note: "1 tablet", medicineId: "m2", since },
      { id: "r3", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6], since },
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
      parentPhone: null,
      relationship: null,
      situations: [],
      language: "hi-IN",
      checkinTime: "08:00",
      familyUpdateTime: "20:00",
      medicines: [],
      reminders: [],
    },
    reminderLog: [],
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
// Round 3 story (spec 2.12): lonely on 4 of the last 5 check-ins, and the last 3
// have far fewer words, slower pauses and shorter replies ("Speaking less").
const LONELY_DAYS = new Set([25, 26, 28, 29]);
const QUIET_FROM = 27;
const SIGNALS_SEED = 20261130; // its own PRNG, so the Round 2 values above never move

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;

export function buildSeedDb(now = new Date()) {
  const profile = defaultProfile(now);
  const rand = mulberry32(20261128);
  const rand2 = mulberry32(SIGNALS_SEED);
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

    const quiet = i >= QUIET_FROM;
    const lonely = LONELY_DAYS.has(i);
    const outingTranscript = wentOut
      ? OUTINGS[Math.floor(rand() * OUTINGS.length)]
      : quiet
        ? "No"
        : "No, stayed home all day";
    const anythingTranscript = lonely
      ? pain
        ? "My knee was hurting and nobody came, I felt lonely"
        : "Nobody came today, I felt lonely"
      : pain
        ? "My knee was hurting"
        : "Nothing else, all fine";
    const mealTranscript = atePoor ? `Just ${meal}, not hungry` : `Had ${meal}`;

    // Fixed Round 3 signals. Small variation only; the alert-driving facts above are fixed.
    const jitter = (spread) => (rand2() - 0.5) * 2 * spread;
    const features = {
      wordsPerAnswer: round1(quiet ? 5 + rand2() : 10.5 + rand2() * 1.5),
      speechRate: round2(quiet ? 1.2 + jitter(0.1) : 1.9 + jitter(0.1)),
      responseLatency: round1(quiet ? 3.8 + jitter(0.3) : 2.0 + jitter(0.2)),
      pausesPerAnswer: round1(quiet ? 2.4 + jitter(0.2) : 1.0 + jitter(0.15)),
      silences: 0,
      retries: 0,
      noAnswerRate: 0,
      lexicalVariety: round2(0.7 + jitter(0.05)),
      selfFocus: round2(0.08 + jitter(0.01)),
      negativeWords: pain || lonely ? 2 : 0,
      positiveWords: pain || lonely || atePoor ? 0 : 1,
      absolutistWords: 0.01,
      minimisingPhrases: 0,
      socialMentions: wentOut ? 1 : 0,
      futureTalk: wentOut ? 1 : 0,
      hedging: 0,
      repetition: 0,
      engagement: quiet || lonely ? 0 : 1,
    };
    const signals = {
      // The phrase behind the feeling, shown on the family's "How {parent} sounded" card.
      quote: lonely ? { about: "lonely", text: anythingTranscript } : null,
      mood: round1(2.4 + jitter(0.2) - (lonely ? 0.5 : 0)),
      energy: 2,
      emotions: {
        lonely: lonely ? round2(0.84 + rand2() * 0.1) : round2(0.05 + rand2() * 0.1),
        sad: round2(0.1 + rand2() * 0.1),
        worried: round2(0.1 + rand2() * 0.1),
        irritable: 0.03,
        scared: 0.02,
        hopeless: 0.03,
        content: lonely ? 0.1 : 0.4,
        grateful: 0.1,
        bored: 0.1,
      },
      playingDown: round2(0.08 + rand2() * 0.1),
      burdenTalk: 0.02,
      safetyConcern: 0.01,
      sleep: 2,
      sleepPoor: round2(0.05 + rand2() * 0.1),
      offTopic: 0.02,
      timeConfusion: 0.01,
    };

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
      features,
      signals,
      signalsBy: "rules",
      record,
      summary: buildSeedSummary(record, profile),
    });
  }

  // Sort oldest first for storage
  checkins.sort((a, b) => (a.date < b.date ? -1 : 1));
  return { profile, checkins, reminderLog: [] };
}
