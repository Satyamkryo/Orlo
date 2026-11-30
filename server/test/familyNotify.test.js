import { describe, it, expect } from "vitest";
import {
  migrateSubscriptions,
  lovedOneSubs,
  familySubs,
  cleanRole,
  cleanFamilyTime,
  familyUpdateTimeOf,
  hasScam,
  instantFamilyAlerts,
  missedMedicineAlerts,
  dailyUpdateText,
  dailyKey,
  weeklyKey,
  shouldSendDaily,
  shouldSendWeekly,
  weeklyNoteText,
  weeklyPushText,
  pruneFamilySent,
} from "../src/lib/familyNotify.js";
import { buildAlerts } from "../src/lib/patterns.js";

const at = (s) => new Date(`${s}+05:30`);

function ci(date, record, extra = {}) {
  return {
    id: `c_${date.replaceAll("-", "")}`,
    date,
    startedAt: `${date}T08:00:00+05:30`,
    completedAt: `${date}T08:02:00+05:30`,
    language: "en-IN",
    turns: [],
    record,
    summary: "Maa took her BP tablet.",
    ...extra,
  };
}

function baseRecord(over = {}) {
  return {
    medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }],
    meal: "rice and dal",
    ateWell: true,
    wentOut: true,
    metPeople: true,
    pain: [],
    mood: "ok",
    urgent: false,
    urgentWords: [],
    medicalQuestion: false,
    ...over,
  };
}

describe("subscription roles", () => {
  it("migrates phones saved before roles existed to lovedOne", () => {
    const subs = migrateSubscriptions([{ endpoint: "https://fcm.googleapis.com/fcm/send/a", keys: { p256dh: "x", auth: "y" } }]);
    expect(subs[0].role).toBe("lovedOne");
    expect(familySubs(subs)).toHaveLength(0);
    expect(lovedOneSubs(subs)).toHaveLength(1);
  });

  it("keeps an explicit family role", () => {
    const subs = migrateSubscriptions([
      { endpoint: "a", role: "lovedOne" },
      { endpoint: "b", role: "family" },
      { endpoint: "c", role: "bogus" },
    ]);
    expect(familySubs(subs).map((s) => s.endpoint)).toEqual(["b"]);
    expect(lovedOneSubs(subs).map((s) => s.endpoint)).toEqual(["a", "c"]);
  });

  it("cleans roles and family times", () => {
    expect(cleanRole("family")).toBe("family");
    expect(cleanRole("lovedOne")).toBe("lovedOne");
    expect(cleanRole(undefined)).toBe("lovedOne");
    expect(cleanRole("admin")).toBe("lovedOne");
    expect(cleanFamilyTime("20:00")).toBe("20:00");
    expect(cleanFamilyTime("8pm")).toBeNull();
    expect(cleanFamilyTime("25:00")).toBeNull();
    expect(familyUpdateTimeOf({})).toBe("20:00");
    expect(familyUpdateTimeOf({ familyUpdateTime: "19:30" })).toBe("19:30");
    expect(familyUpdateTimeOf({ familyUpdateTime: "nope" })).toBe("20:00");
  });
});

describe("scam alerts", () => {
  it("fires from record.flags.scam with the OTP wording", () => {
    const checkins = [ci("2026-11-28", { ...baseRecord(), flags: { scam: true } }, { signals: { safetyConcern: 0 } })];
    const alerts = buildAlerts({ minHistory: 0, profile: { parentCallName: "Maa" }, checkins, now: at("2026-11-28T09:00:00") });
    const found = alerts.find((a) => a.type === "scam");
    expect(found).toBeDefined();
    expect(found.detail).toBe("Maa mentioned a call asking for an OTP or bank details.");
    expect(found.evidence).toEqual({ count: 1, window: 1 });
  });

  it("fires from day 1, while still learning", () => {
    const checkins = [ci("2026-11-28", { ...baseRecord(), flags: { scam: true } })];
    const alerts = buildAlerts({ profile: { parentCallName: "Maa" }, checkins, now: at("2026-11-28T09:00:00") });
    expect(alerts.map((a) => a.type)).toContain("scam");
  });

  it("does not fire without a scam flag or scam words", () => {
    const checkins = [ci("2026-11-28", baseRecord())];
    const alerts = buildAlerts({ minHistory: 0, profile: {}, checkins, now: at("2026-11-28T09:00:00") });
    expect(alerts.map((a) => a.type)).not.toContain("scam");
  });

  it("hasScam reads flags, scam and transcripts", () => {
    expect(hasScam({ record: { flags: { scam: true } }, turns: [] })).toBe(true);
    expect(hasScam({ record: { scam: true }, turns: [] })).toBe(true);
    expect(hasScam({ record: {}, turns: [{ transcript: "Someone called about my OTP", englishTranscript: "" }] })).toBe(true);
    expect(hasScam({ record: {}, turns: [{ transcript: "Had rice and dal", englishTranscript: "" }] })).toBe(false);
    expect(hasScam(null)).toBe(false);
  });
});

describe("instant family alerts", () => {
  const profile = { parentCallName: "Maa" };

  it("rings urgent, safety (with helpline) and scam, each once per check-in", () => {
    const checkin = ci(
      "2026-11-28",
      { ...baseRecord(), urgent: true, urgentWords: ["fell"], flags: { scam: true } },
      { turns: [], signals: { safetyConcern: 0.7 } }
    );
    const alerts = instantFamilyAlerts({ checkin, profile });
    expect(alerts.map((a) => a.type).sort()).toEqual(["safety", "scam", "urgent"]);
    expect(alerts.map((a) => a.key)).toEqual([
      `instant:${checkin.id}:urgent`,
      `instant:${checkin.id}:safety`,
      `instant:${checkin.id}:scam`,
    ]);
    expect(alerts.find((a) => a.type === "safety").body).toContain("Tele-MANAS helpline: 14416 (free, 24×7)");
    expect(alerts.find((a) => a.type === "scam").body).toBe("Maa mentioned a call asking for an OTP or bank details.");
  });

  it("is quiet when there is nothing to ring about", () => {
    const checkin = ci("2026-11-28", baseRecord(), { signals: { safetyConcern: 0.1 } });
    expect(instantFamilyAlerts({ checkin, profile })).toEqual([]);
    expect(instantFamilyAlerts({ checkin: null, profile })).toEqual([]);
  });
});

describe("missed medicine pushes", () => {
  const MED = { id: "r1", type: "medicine", label: "BP tablet", times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" };

  it("rings a medicine missed 2 h after its time", () => {
    // 08:00 + 2 h = 10:00; at 10:30 the occurrence is "missed".
    const alerts = missedMedicineAlerts({ reminders: [MED], log: [], now: at("2026-11-28T10:30:00"), profile: { parentCallName: "Maa" } });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].key).toBe("missed-med:r1@2026-11-28@08:00");
    expect(alerts[0].body).toContain("missed");
  });

  it("does not ring before the 2 h grace period or once done", () => {
    expect(missedMedicineAlerts({ reminders: [MED], log: [], now: at("2026-11-28T09:00:00") })).toEqual([]);
  });
});

describe("daily update text", () => {
  const profile = { parentCallName: "Maa" };

  it("says so plainly when there is no check-in", () => {
    expect(dailyUpdateText({ profile, checkin: null })).toBe("Maa hasn't talked with Orlo today.");
  });

  it("summarises the day in a line or two", () => {
    const checkin = ci(
      "2026-11-28",
      {
        ...baseRecord({ pain: [{ bodyPart: "knee", words: "hurt" }] }),
        askedQuestions: ["Can I take two tablets?"],
        requests: [{ text: "Call Rahul on Sunday" }],
      },
      { signals: { mood: 0.8, sleepPoor: 0.9, sleep: 0 }, summary: "Maa took her BP tablet. Ate little. Did not go out." }
    );
    const text = dailyUpdateText({
      profile,
      checkin,
      reminders: [{ id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" }],
      log: [],
      now: at("2026-11-28T21:00:00"),
    });
    expect(text).toContain("Maa took her BP tablet");
    expect(text).toContain("sounded low");
    expect(text).toContain("slept badly");
    expect(text).toContain("knee pain");
    expect(text).toContain("Can I take two tablets?");
    expect(text).toContain("Call Rahul on Sunday");
  });
});

describe("daily and weekly timing", () => {
  const profile = { parentCallName: "Maa", familyUpdateTime: "20:00" };

  it("validates the family update time", () => {
    expect(shouldSendDaily(at("2026-11-28T19:59:00"), profile, [])).toBe(false);
    expect(shouldSendDaily(at("2026-11-28T20:00:00"), profile, [])).toBe(true);
    expect(shouldSendDaily(at("2026-11-28T21:00:00"), profile, [dailyKey("2026-11-28")])).toBe(false);
  });

  it("sends the weekly note only on Sundays at the family time", () => {
    // 2026-11-29 is a Sunday.
    expect(shouldSendWeekly(at("2026-11-29T20:00:00"), profile, [])).toBe(true);
    expect(shouldSendWeekly(at("2026-11-28T20:00:00"), profile, [])).toBe(false); // Saturday
    expect(shouldSendWeekly(at("2026-11-29T19:00:00"), profile, [])).toBe(false);
    expect(shouldSendWeekly(at("2026-11-29T20:00:00"), profile, [weeklyKey("2026-11-29")])).toBe(false);
  });

  it("reads the weekly note wherever Prompt 3 stores it, or skips quietly", () => {
    expect(weeklyNoteText({})).toBeNull();
    expect(weeklyNoteText({ weeklyNote: "  " })).toBeNull();
    expect(weeklyNoteText({ weeklyNote: "A calm week." })).toBe("A calm week.");
    // Where GET /api/weekly stores it: per ISO week, newest wins.
    expect(
      weeklyNoteText({
        weeklyNotes: {
          "2026-W47": { text: "Older week.", by: "rules", at: "2026-11-22T14:30:00.000Z" },
          "2026-W48": { text: "This week.", by: "sarvam", at: "2026-11-29T14:30:00.000Z" },
        },
      })
    ).toBe("This week.");
    expect(weeklyPushText({ profile, note: "Steady week.\nMore." })).toContain("Maa's weekly note is ready");
  });

  it("keeps the sent-key log small", () => {
    const kept = pruneFamilySent(["daily@2026-11-01", "daily@2026-11-28", "instant:c_1:urgent"], "2026-11-28");
    expect(kept).toContain("daily@2026-11-28");
    expect(kept).toContain("instant:c_1:urgent");
    expect(kept).not.toContain("daily@2026-11-01");
  });
});
