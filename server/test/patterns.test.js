import { describe, it, expect } from "vitest";
import { buildAlerts as buildAlertsReal, buildSeries, buildSummaryView, medsTakenFor } from "../src/lib/patterns.js";

// The Round 2 rules are tested on small fixtures, so history gating is switched off here.
// The gating itself (fewer than 7 check-ins) is tested in themes.test.js.
const buildAlerts = (args) => buildAlertsReal({ minHistory: 0, ...args });
import { buildSeedDb } from "../src/lib/seed.js";

const profile = {
  parentCallName: "Maa",
  childName: "Rahul",
  checkinTime: "08:00",
};

function ci(date, record, extra = {}) {
  return {
    id: `c_${date.replaceAll("-", "")}`,
    date,
    startedAt: `${date}T08:00:00+05:30`,
    completedAt: `${date}T08:02:00+05:30`,
    language: "hi-IN",
    speechProvider: "browser",
    isDemo: false,
    turns: [],
    record,
    summary: "x",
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
    replySecondsAvg: 40,
    ...over,
  };
}

function dates(n, end = "2026-11-27") {
  const out = [];
  const endMs = new Date(`${end}T12:00:00+05:30`).getTime();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(endMs - i * 86400000);
    const s = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    out.push(s);
  }
  return out;
}

describe("urgent", () => {
  it("triggers when today's check-in has urgent words", () => {
    const checkins = [
      ci("2026-11-28", baseRecord({ urgent: true, urgentWords: ["fell"] })),
    ];
    const alerts = buildAlerts({
      profile,
      checkins,
      now: new Date("2026-11-28T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).toContain("urgent");
  });

  it("does not trigger when only an older day was urgent", () => {
    const checkins = [
      ci("2026-11-27", baseRecord({ urgent: true, urgentWords: ["fell"] })),
      ci("2026-11-28", baseRecord()),
    ];
    const alerts = buildAlerts({
      profile,
      checkins,
      now: new Date("2026-11-28T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("urgent");
  });

  it("ignores null records", () => {
    const checkins = [ci("2026-11-28", null)];
    expect(() =>
      buildAlerts({ profile, checkins, now: new Date("2026-11-28T09:00:00+05:30") })
    ).not.toThrow();
  });
});

describe("missed check-in", () => {
  it("triggers after checkinTime + 2h with no check-in today", () => {
    const alerts = buildAlerts({
      profile,
      checkins: [ci("2026-11-27", baseRecord())],
      now: new Date("2026-11-28T11:30:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).toContain("missed_checkin");
  });

  it("does not trigger before the grace period", () => {
    const alerts = buildAlerts({
      profile,
      checkins: [ci("2026-11-27", baseRecord())],
      now: new Date("2026-11-28T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("missed_checkin");
  });

  it("does not trigger once today has a check-in", () => {
    const alerts = buildAlerts({
      profile,
      checkins: [ci("2026-11-28", baseRecord())],
      now: new Date("2026-11-28T18:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("missed_checkin");
  });
});

describe("medicine missed", () => {
  it("triggers when the same medicine is no on the 2 latest days", () => {
    const checkins = [
      ci("2026-11-26", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: "no" }] })),
      ci("2026-11-27", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: "no" }] })),
    ];
    const alerts = buildAlerts({
      profile,
      checkins,
      now: new Date("2026-11-27T09:00:00+05:30"),
    });
    const found = alerts.filter((a) => a.type === "medicine_missed");
    expect(found).toHaveLength(1);
    expect(found[0].evidence).toEqual({ count: 2, window: 2 });
  });

  it("does not trigger when the latest day was taken", () => {
    const checkins = [
      ci("2026-11-26", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: "no" }] })),
      ci("2026-11-27", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }] })),
    ];
    const alerts = buildAlerts({
      profile,
      checkins,
      now: new Date("2026-11-27T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("medicine_missed");
  });

  it("does not count unknown as missed", () => {
    const checkins = [
      ci("2026-11-26", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: null }] })),
      ci("2026-11-27", baseRecord({ medicines: [{ id: "m1", name: "BP tablet", taken: "no" }] })),
    ];
    const alerts = buildAlerts({
      profile,
      checkins,
      now: new Date("2026-11-27T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("medicine_missed");
  });
});

describe("pain repeating", () => {
  it("triggers on 3+ of the last 7 with evidence", () => {
    const ds = dates(7);
    const checkins = ds.map((d, i) =>
      ci(d, baseRecord(i < 3 ? { pain: [{ bodyPart: "knee", words: "hurt" }] } : {}))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    const found = alerts.find((a) => a.type === "pain_repeating");
    expect(found).toBeDefined();
    expect(found.evidence).toEqual({ count: 3, window: 7 });
    expect(found.detail).toMatch(/3 of the last 7/);
  });

  it("does not trigger on 2 of the last 7", () => {
    const ds = dates(7);
    const checkins = ds.map((d, i) =>
      ci(d, baseRecord(i < 2 ? { pain: [{ bodyPart: "knee", words: "hurt" }] } : {}))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.map((a) => a.type)).not.toContain("pain_repeating");
  });

  it("handles null pain lists", () => {
    const ds = dates(7);
    const checkins = ds.map((d) => ci(d, baseRecord({ pain: null })));
    expect(() =>
      buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") })
    ).not.toThrow();
  });
});

describe("not going out", () => {
  it("triggers when all of the last 7 stayed home", () => {
    const checkins = dates(7).map((d) => ci(d, baseRecord({ wentOut: false, metPeople: false })));
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    const found = alerts.find((a) => a.type === "not_going_out");
    expect(found).toBeDefined();
    expect(found.evidence).toEqual({ count: 7, window: 7 });
  });

  it("does not trigger when one day went out", () => {
    const checkins = dates(7).map((d, i) =>
      ci(d, baseRecord(i === 3 ? { wentOut: true } : { wentOut: false }))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.map((a) => a.type)).not.toContain("not_going_out");
  });

  it("does not treat unknown as staying home", () => {
    const checkins = dates(7).map((d, i) =>
      ci(d, baseRecord(i === 0 ? { wentOut: null } : { wentOut: false }))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.map((a) => a.type)).not.toContain("not_going_out");
  });
});

describe("eating less", () => {
  it("triggers on 3+ poor appetite days", () => {
    const checkins = dates(7).map((d, i) =>
      ci(d, baseRecord(i < 3 ? { ateWell: false, meal: "a little rice" } : {}))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.find((a) => a.type === "eating_less")?.evidence).toEqual({
      count: 3,
      window: 7,
    });
  });

  it("does not trigger on 2 poor days", () => {
    const checkins = dates(7).map((d, i) =>
      ci(d, baseRecord(i < 2 ? { ateWell: false } : {}))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.map((a) => a.type)).not.toContain("eating_less");
  });

  it("ignores unknown appetite", () => {
    const checkins = dates(7).map((d, i) =>
      ci(d, baseRecord(i < 2 ? { ateWell: false } : { ateWell: null }))
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-27T09:00:00+05:30") });
    expect(alerts.map((a) => a.type)).not.toContain("eating_less");
  });
});

describe("shorter replies (now part of Speaking less)", () => {
  function seventeen(recentAvg, prevAvg, prevNull = false) {
    const ds = dates(17);
    return ds.map((d, i) =>
      ci(
        d,
        baseRecord({
          replySecondsAvg: i >= 14 ? recentAvg : prevNull && i === 0 ? null : prevAvg,
        })
      )
    );
  }

  it("triggers when the last 3 average under half of the previous 14", () => {
    const alerts = buildAlerts({
      profile,
      checkins: seventeen(14, 40),
      now: new Date("2026-11-27T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).toContain("speaking_less");
  });

  it("does not trigger when replies only dip a little", () => {
    const alerts = buildAlerts({
      profile,
      checkins: seventeen(30, 40),
      now: new Date("2026-11-27T09:00:00+05:30"),
    });
    expect(alerts.map((a) => a.type)).not.toContain("speaking_less");
  });

  it("needs at least 17 days and real numbers", () => {
    const short = dates(10).map((d) => ci(d, baseRecord({ replySecondsAvg: 5 })));
    expect(
      buildAlerts({ profile, checkins: short, now: new Date("2026-11-27T09:00:00+05:30") }).map(
        (a) => a.type
      )
    ).not.toContain("speaking_less");

    const nulls = seventeen(null, 40);
    expect(
      buildAlerts({ profile, checkins: nulls, now: new Date("2026-11-27T09:00:00+05:30") }).map(
        (a) => a.type
      )
    ).not.toContain("speaking_less");
  });
});

describe("series + sorting", () => {
  it("maps medsTaken and pain flags for the last 30", () => {
    const checkins = [
      ci("2026-11-26", baseRecord({ medicines: [{ id: "m1", taken: "unclear", name: "BP" }] })),
      ci("2026-11-27", baseRecord({ pain: [{ bodyPart: "knee", words: "x" }] })),
    ];
    const series = buildSeries(checkins);
    expect(series).toHaveLength(2);
    expect(series[0].medsTaken).toBe("unclear");
    expect(series[1].pain).toBe(true);
  });

  it("treats unknown taken as null medsTaken", () => {
    expect(medsTakenFor({ medicines: [{ taken: null }] })).toBe(null);
    expect(medsTakenFor({ medicines: [] })).toBe(null);
  });

  it("sorts urgent before warning before info", () => {
    const ds = dates(17, "2026-11-28");
    const checkins = ds.map((d, i) =>
      ci(
        d,
        baseRecord({
          wentOut: false,
          metPeople: false,
          ateWell: i >= 14 ? false : true,
          pain: i >= 10 ? [{ bodyPart: "knee", words: "hurt" }] : [],
          replySecondsAvg: i >= 14 ? 10 : 40,
          urgent: d === "2026-11-28",
          urgentWords: d === "2026-11-28" ? ["fell"] : [],
        })
      )
    );
    const alerts = buildAlerts({ profile, checkins, now: new Date("2026-11-28T09:00:00+05:30") });
    const order = alerts.map((a) => a.severity);
    const rank = { urgent: 0, warning: 1, info: 2 };
    expect(order[0]).toBe("urgent");
    expect(order.length).toBeGreaterThan(2);
    // never a less severe alert ahead of a more severe one
    expect(order.every((s, i) => i === 0 || rank[order[i - 1]] <= rank[s])).toBe(true);
  });
});

describe("seed → alerts (spec 2.12)", () => {
  it("produces exactly the 5 expected alerts at 09:00", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    const db = buildSeedDb(now);
    const view = buildSummaryView({ profile: db.profile, checkins: db.checkins, now });
    const types = view.alerts.map((a) => a.type);
    expect(types).toEqual(["loneliness", "speaking_less", "pain_repeating", "not_going_out", "eating_less"]);
    expect(view.alerts.find((a) => a.type === "loneliness")?.evidence).toEqual({ count: 4, window: 5 });
    const speaking = view.alerts.find((a) => a.type === "speaking_less");
    expect(speaking?.evidence).toEqual({ count: 3, window: 5 });
    expect(speaking?.detail).toMatch(/About half as many words as usual/);
    expect(speaking?.detail).toMatch(/longer pauses/);
    expect(view.learning).toBeNull();
    expect(view.alerts.find((a) => a.type === "pain_repeating")?.evidence).toEqual({
      count: 5,
      window: 7,
    });
    expect(view.alerts.find((a) => a.type === "not_going_out")?.evidence).toEqual({
      count: 7,
      window: 7,
    });
    expect(view.alerts.find((a) => a.type === "eating_less")?.evidence).toEqual({
      count: 3,
      window: 7,
    });
    expect(view.series).toHaveLength(30);
    expect(view.today.checkin).toBeNull();
  });
});
