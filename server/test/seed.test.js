import { describe, it, expect } from "vitest";
import { buildSeedDb, defaultProfile, kolkataDateString } from "../src/lib/seed.js";

describe("seed", () => {
  it("builds 30 demo days ending yesterday with the fixed story", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    const db = buildSeedDb(now);

    expect(db.profile).toEqual(defaultProfile(now));
    expect(db.checkins).toHaveLength(30);
    expect(db.checkins[29].date).toBe("2026-11-27");
    expect(kolkataDateString(now)).toBe("2026-11-28");
    expect(db.checkins.every((c) => c.isDemo === true)).toBe(true);
    expect(db.checkins.every((c) => c.turns.every((t) => !t.audioUrl))).toBe(true);

    const last7 = db.checkins.slice(-7);
    expect(last7.filter((c) => c.record.pain.length > 0)).toHaveLength(5);
    expect(db.checkins.slice(0, 23).filter((c) => c.record.pain.length > 0)).toHaveLength(2);
    expect(last7.filter((c) => c.record.wentOut === false)).toHaveLength(7);
    expect(last7.filter((c) => c.record.ateWell === false)).toHaveLength(3);
    expect(db.checkins.filter((c) => c.record.medicines[0].taken === "no")).toHaveLength(1);
    expect(db.checkins.every((c) => c.record.medicines[1].taken === "yes")).toBe(true);
  });

  it("is deterministic for the same now", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    expect(buildSeedDb(now)).toEqual(buildSeedDb(now));
  });
});
