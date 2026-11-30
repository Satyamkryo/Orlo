import { describe, it, expect } from "vitest";
import { buildAlerts, buildSummaryView, MIN_HISTORY } from "../src/lib/patterns.js";
import { median, mad, baselineOf, isOff, trendsWorse } from "../src/lib/baseline.js";
import { buildSeedDb } from "../src/lib/seed.js";
import { repeatedStoryDays } from "../src/lib/speechFeatures.js";

const profile = { parentCallName: "Maa", childName: "Rahul", checkinTime: "08:00" };
const NOW = new Date("2026-11-28T09:00:00+05:30");

function days(n, end = "2026-11-27") {
  const endMs = new Date(`${end}T12:00:00+05:30`).getTime();
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(endMs - (n - 1 - k) * 86400000);
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  });
}

const baseSignals = () => ({
  mood: 2.4, energy: 2, emotions: { lonely: 0.05, sad: 0.1, worried: 0.1, irritable: 0, scared: 0, hopeless: 0, content: 0.4, grateful: 0.1, bored: 0.1 },
  playingDown: 0.05, burdenTalk: 0.02, safetyConcern: 0.01, sleep: 2, sleepPoor: 0.05, offTopic: 0.02, timeConfusion: 0.01,
});
const baseFeatures = () => ({ wordsPerAnswer: 11, speechRate: 1.9, responseLatency: 2, pausesPerAnswer: 1, repetition: 0 });

// n check-ins; patch(i, signals, features) edits check-in i in place.
function history(n, patch = () => {}, end) {
  return days(n, end).map((date, i) => {
    const signals = baseSignals();
    const features = baseFeatures();
    patch(i, signals, features);
    return {
      id: `c_${date}`, date, turns: [], summary: "x",
      record: { medicines: [], pain: [], wentOut: true, ateWell: true, replySecondsAvg: 40 },
      features, signals,
    };
  });
}

const types = (checkins, over = {}) => buildAlerts({ profile, checkins, now: NOW, ...over }).map((a) => a.type);
const find = (checkins, type) => buildAlerts({ profile, checkins, now: NOW }).find((a) => a.type === type);

describe("baseline.js", () => {
  it("computes median and MAD", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(mad([1, 1, 1, 1])).toBe(0);
    expect(mad([1, 2, 3, 4, 100])).toBeCloseTo(1.4826 * 1, 3);
  });

  it("learns from the last 21 values only, and needs 4", () => {
    expect(baselineOf([1, 2, 3])).toBeNull();
    const many = [...Array(30).fill(0), ...Array(21).fill(10)];
    expect(baselineOf(many).median).toBe(10);
    expect(baselineOf([1, null, 2, undefined, 3, 4]).n).toBe(4);
  });

  it("keeps a very steady person from flagging tiny changes (minSpread)", () => {
    const b = baselineOf([11, 11, 11, 11, 11, 11], { minSpread: 1 });
    expect(b.spread).toBe(1);
    expect(isOff(9.5, b, { direction: "low" })).toBe(false);
    expect(isOff(8.5, b, { direction: "low" })).toBe(true);
    expect(baselineOf([10, 10, 10, 10], { minSpread: { rel: 0.15 } }).spread).toBeCloseTo(1.5);
  });

  it("isOff handles floors, direction, null and missing baseline", () => {
    expect(isOff(1, null, { direction: "low", floor: 1 })).toBe(true);
    expect(isOff(1.5, null, { direction: "low", floor: 1 })).toBe(false);
    expect(isOff(null, { median: 2, spread: 0.5 })).toBe(false);
    const b = { median: 2, spread: 0.5 };
    expect(isOff(3.2, b, { direction: "high" })).toBe(true);
    expect(isOff(2.9, b, { direction: "high" })).toBe(false);
  });

  it("trendsWorse needs a steady move and enough points", () => {
    expect(trendsWorse([3, 3, 2.5, 2, 2, 1.5, 1.5], { direction: "low", change: 1 })).toBe(true);
    expect(trendsWorse([3, 3, 3, 3, 3, 3, 3], { direction: "low", change: 1 })).toBe(false);
    expect(trendsWorse([3, 2, 1], { direction: "low", change: 1 })).toBe(false);
    expect(trendsWorse([1, 1, 1.2, 2, 2.5, 3], { direction: "high", change: 1 })).toBe(true);
  });
});

describe("still learning: fewer than 7 check-ins", () => {
  it("shows no non-urgent alert, however bad the signals look", () => {
    const six = history(MIN_HISTORY - 1, (i, s) => {
      s.mood = 0.5;
      s.emotions.lonely = 0.95;
      s.sleepPoor = 0.95;
    });
    expect(types(six, { minHistory: undefined })).toEqual([]);
    const view = buildSummaryView({ profile, checkins: six, now: NOW });
    expect(view.alerts).toEqual([]);
    expect(view.learning).toEqual({ have: 6, needed: 7 });
  });

  it("the same signals alert once there are 7", () => {
    const seven = history(MIN_HISTORY, (i, s) => {
      if (i >= 2) s.emotions.lonely = 0.9;
    });
    expect(types(seven, { minHistory: undefined })).toContain("loneliness");
    expect(buildSummaryView({ profile, checkins: seven, now: NOW }).learning).toBeNull();
  });

  it("urgent and safety alerts still fire with one check-in", () => {
    const urgent = history(1, (i, s) => {}, "2026-11-28");
    urgent[0].record.urgent = true;
    urgent[0].record.urgentWords = ["fell"];
    expect(types(urgent, { minHistory: undefined })).toEqual(["urgent"]);
    const safety = history(2, (i, s) => (s.safetyConcern = i === 1 ? 0.9 : 0.01), "2026-11-28");
    expect(types(safety, { minHistory: undefined })).toEqual(["safety"]);
  });

  it("missed check-in and medicine-missed also wait for 7 check-ins", () => {
    expect(buildAlertsDefault([])).toEqual([]);
  });
});

const buildAlertsDefault = (checkins) => buildAlerts({ profile, checkins, now: new Date("2026-11-28T15:00:00+05:30") });

describe("loneliness", () => {
  it("fires at 3 of the last 5, with evidence", () => {
    const c = history(12, (i, s) => {
      if ([7, 9, 11].includes(i)) s.emotions.lonely = 0.85;
    });
    const a = find(c, "loneliness");
    expect(a.evidence).toEqual({ count: 3, window: 5 });
    expect(a.detail).toBe("Maa talked about feeling lonely on 3 of the last 5 days.");
  });

  it("does not fire for one bad day, a weak probability or a missing value", () => {
    expect(types(history(12, (i, s) => i === 11 && (s.emotions.lonely = 0.99)))).not.toContain("loneliness");
    expect(types(history(12, (i, s) => i >= 7 && (s.emotions.lonely = 0.7)))).not.toContain("loneliness");
    expect(types(history(12, (i, s) => i >= 7 && delete s.emotions.lonely))).not.toContain("loneliness");
  });
});

describe("mood", () => {
  it("fires when mood crosses the floor on 3 of the last 5", () => {
    const c = history(14, (i, s) => i >= 9 && i % 2 === 1 && (s.mood = 0.9));
    expect(find(c, "mood").evidence).toEqual({ count: 3, window: 5 });
  });

  it("is measured against their own normal, not a fixed number", () => {
    // a person who is usually at 3.8 and drops to 2.2 for 3 days is off, though 2.2 is "okay"
    const c = history(14, (i, s) => {
      s.mood = i >= 11 ? 2.2 : 3.8;
    });
    expect(find(c, "mood").evidence).toEqual({ count: 3, window: 5 });
    // a person who always sits at 2.2 is not
    const steady = history(14, (i, s) => (s.mood = 2.2));
    expect(types(steady)).not.toContain("mood");
  });

  it("fires on a steady 7-check-in drift even when no day crosses the line", () => {
    const moods = [3.4, 3.3, 3.1, 2.8, 2.6, 2.4, 2.2];
    const c = history(14, (i, s) => {
      s.mood = i >= 7 ? moods[i - 7] : 3.4;
    });
    const a = find(c, "mood");
    expect(a).toBeTruthy();
    expect(a.evidence).toEqual({ count: 7, window: 7 });
  });
});

describe("speaking less", () => {
  const quiet = (from) => (i, s, f) => {
    if (i >= from) {
      f.wordsPerAnswer = 5;
      f.pausesPerAnswer = 2.5;
    }
  };

  it("fires when words fall below their own normal on 3 of the last 5, and says how", () => {
    const a = find(history(20, quiet(17)), "speaking_less");
    expect(a.evidence).toEqual({ count: 3, window: 5 });
    expect(a.detail).toBe("About half as many words as usual this week, and longer pauses.");
  });

  it("does not fire for a short answer on one day, or when features are missing", () => {
    expect(types(history(20, quiet(19)))).not.toContain("speaking_less");
    const missing = history(20, (i, s, f) => i >= 17 && (f.wordsPerAnswer = null));
    expect(types(missing)).not.toContain("speaking_less");
  });

  it("a naturally quiet person is not flagged for being quiet", () => {
    expect(types(history(20, (i, s, f) => (f.wordsPerAnswer = 4)))).not.toContain("speaking_less");
  });
});

describe("sleep, energy, playing it down, memory", () => {
  it("sleep: poor on 3 of the last 5 nights", () => {
    const a = find(history(10, (i, s) => i >= 5 && i !== 7 && (s.sleepPoor = 0.9)), "sleep_energy");
    expect(a.evidence).toEqual({ count: 4, window: 5 });
    expect(a.detail).toBe("Maa slept badly on 4 of the last 5 nights.");
  });

  it("energy: tired on 3 of the last 5", () => {
    const a = find(history(10, (i, s) => i >= 7 && (s.energy = 1)), "sleep_energy");
    expect(a.evidence).toEqual({ count: 3, window: 5 });
  });

  it("playing it down: info, 3 of the last 7", () => {
    const a = find(history(10, (i, s) => [4, 6, 8].includes(i) && (s.playingDown = 0.85)), "playing_down");
    expect(a.severity).toBe("info");
    expect(a.evidence).toEqual({ count: 3, window: 7 });
    expect(a.detail).toMatch(/while mentioning a problem on 3 of the last 7 days/);
  });

  it("memory: the same story on 3 days, worded as a gentle check, no diagnosis", () => {
    const a = find(history(10, (i, s, f) => [5, 7, 9].includes(i) && (f.repetition = 1)), "memory_attention");
    expect(a.severity).toBe("info");
    expect(a.detail).toMatch(/Worth a gentle check\.$/);
  });

  it("memory: the same long answer told as new on 3 different days", () => {
    const story = "the old temple near the river has a big festival every winter and many people come";
    const c = history(10);
    for (const i of [4, 6, 8]) c[i].turns = [{ questionId: "ask_anything", transcript: story, englishTranscript: story, inputMethod: "voice" }];
    expect(repeatedStoryDays(c.slice(-7))).toBe(3);
    expect(types(c)).toContain("memory_attention");
    expect(repeatedStoryDays(history(7))).toBe(0);
  });
});

describe("safety", () => {
  it("fires at 0.60 (lower than other probabilities) and carries the helpline", () => {
    const c = history(10, (i, s) => i === 9 && (s.safetyConcern = 0.6), "2026-11-28");
    const a = find(c, "safety");
    expect(a.severity).toBe("urgent");
    expect(a.title).toBe("Maa said something worrying");
    expect(a.detail).toMatch(/Please call them now/);
    expect(a.detail).toMatch(/14416/);
    expect(a.helpline).toEqual({ name: "Tele-MANAS", number: "14416", note: "free, 24×7" });
    expect(buildAlerts({ profile, checkins: c, now: NOW })[0].type).toBe("safety");
  });

  it("does not fire below 0.60, or from an older day", () => {
    expect(types(history(10, (i, s) => i === 9 && (s.safetyConcern = 0.59), "2026-11-28"))).not.toContain("safety");
    expect(types(history(10, (i, s) => i === 5 && (s.safetyConcern = 0.95), "2026-11-28"))).not.toContain("safety");
  });
});

describe("caps, order and wording", () => {
  it("the seed's alerts all carry evidence, and no alert names a disease", () => {
    const db = buildSeedDb(NOW);
    const view = buildSummaryView({ profile: db.profile, checkins: db.checkins, now: NOW });
    expect(view.alerts.map((a) => a.type)).toEqual(["loneliness", "speaking_less", "pain_repeating", "not_going_out", "eating_less"]);
    for (const a of view.alerts) {
      expect(a.evidence.count).toBeGreaterThan(0);
      expect(a.evidence.window).toBeGreaterThanOrEqual(a.evidence.count);
    }
  });

  it("no alert text names a disease or diagnosis, whatever fires", () => {
    const c = history(20, (i, s, f) => {
      if (i >= 15) {
        s.mood = 0.5; s.emotions.lonely = 0.95; s.sleepPoor = 0.95; s.playingDown = 0.9; s.safetyConcern = 0.9;
        f.wordsPerAnswer = 3; f.pausesPerAnswer = 4; f.repetition = 1;
      }
    }, "2026-11-28");
    const alerts = buildAlerts({ profile, checkins: c, now: NOW });
    expect(alerts.length).toBeGreaterThanOrEqual(6);
    const text = JSON.stringify(alerts).toLowerCase();
    for (const bad of ["depress", "dementia", "alzheimer", "anxiety", "disorder", "diagnos", "illness", "disease"]) {
      expect(text, bad).not.toContain(bad);
    }
  });
});
