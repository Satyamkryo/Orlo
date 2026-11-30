import { describe, it, expect } from "vitest";
import { buildToday, mergeRecords } from "../src/lib/today.js";
import { buildSummaryView } from "../src/lib/patterns.js";

const talk = (id, date, at, record, extra = {}) => ({
  id,
  date,
  completedAt: `${date}T${at}:00+05:30`,
  summary: `summary ${id}`,
  record: { medicines: [], pain: [], urgentWords: [], ...record },
  ...extra,
});

describe("today's card", () => {
  it("is empty before the first talk of the day, even with yesterday's talks", () => {
    const today = buildToday([talk("a", "2026-11-29", "08:00", { meal: "roti" })], "2026-11-30");
    expect(today.checkin).toBeNull();
    expect(today.talks).toEqual([]);
    expect(today.record).toBeNull();
  });

  it("one talk: its own saved summary and record", () => {
    const one = talk("a", "2026-11-30", "08:00", { meal: "roti", ateWell: true });
    const today = buildToday([one], "2026-11-30");
    expect(today.checkin.id).toBe("a");
    expect(today.talks.map((t) => t.summary)).toEqual(["summary a"]);
    expect(today.record).toBe(one.record);
  });

  it("a second talk adds to the first, in order, and fills in what was unclear", () => {
    const morning = talk("a", "2026-11-30", "08:00", {
      medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }, { id: "m2", name: "Sugar tablet", taken: "unclear" }],
      meal: null,
      wentOut: null,
      pain: [{ bodyPart: "knee", words: "knee hurts" }],
    });
    const evening = talk("b", "2026-11-30", "20:00", {
      medicines: [{ id: "m2", name: "Sugar tablet", taken: "yes" }],
      meal: "dal chawal",
      ateWell: true,
      wentOut: false,
      pain: [{ bodyPart: "knee", words: "still the knee" }],
    });
    const yesterday = talk("y", "2026-11-29", "21:00", { meal: "khichdi" });
    const today = buildToday([evening, yesterday, morning], "2026-11-30");
    expect(today.checkin.id).toBe("b");
    expect(today.talks.map((t) => t.id)).toEqual(["a", "b"]);
    expect(today.record.medicines).toEqual([
      { id: "m1", name: "BP tablet", taken: "yes" },
      { id: "m2", name: "Sugar tablet", taken: "yes" },
    ]);
    expect(today.record.meal).toBe("dal chawal");
    expect(today.record.wentOut).toBe(false);
    expect(today.record.pain).toHaveLength(1);
    expect(today.summary).toBe("summary a summary b");
  });

  it("going out once counts for the day, and urgent words from any talk stay", () => {
    const merged = mergeRecords([
      talk("a", "2026-11-30", "08:00", { wentOut: true, urgent: true, urgentWords: ["fell"] }),
      talk("b", "2026-11-30", "18:00", { wentOut: false }),
    ]);
    expect(merged.wentOut).toBe(true);
    expect(merged.urgent).toBe(true);
    expect(merged.urgentWords).toEqual(["fell"]);
  });

  it("the summary view carries the merged day", () => {
    const now = new Date("2026-11-30T15:00:00Z");
    const view = buildSummaryView({
      checkins: [talk("a", "2026-11-30", "08:00", { meal: "roti" }), talk("b", "2026-11-30", "19:00", { wentOut: true })],
      now,
    });
    expect(view.today.talks).toHaveLength(2);
    expect(view.today.record.meal).toBe("roti");
    expect(view.today.record.wentOut).toBe(true);
  });
});
