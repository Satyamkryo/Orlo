import { describe, it, expect } from "vitest";
import {
  remindersOf, withReminders, timeLabel, daysLabel, occurrencesDue, ALL_DAYS,
} from "../../web/src/lib/reminders.js";

const profile = {
  medicines: [
    { id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" },
    { id: "m2", name: "Sugar tablet", dose: "", time: "20:00" },
  ],
};

describe("client reminders", () => {
  it("derives reminders from medicines when the profile has none", () => {
    const list = remindersOf(profile);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ type: "medicine", label: "BP tablet", times: ["08:00"], note: "1 tablet", medicineId: "m1" });
    expect(list[1].note).toBeUndefined();
  });

  it("uses the profile's own reminders when present, even when empty", () => {
    expect(remindersOf({ ...profile, reminders: [] })).toEqual([]);
  });

  it("mirrors medicine reminders back into medicines and keeps the others", () => {
    const list = [
      ...remindersOf(profile),
      { id: "r9", type: "walk", label: "Evening walk", times: ["18:00"], days: [1, 3] },
    ];
    const next = withReminders(profile, list);
    expect(next.medicines).toEqual([
      { id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" },
      { id: "m2", name: "Sugar tablet", dose: "", time: "20:00" },
    ]);
    expect(next.reminders).toHaveLength(3);
    expect(next.reminders[2].type).toBe("walk");
    // A new medicine reminder gets a medicine id.
    const added = withReminders(profile, [...list, { id: "r10", type: "medicine", label: "Vitamin", times: ["09:00"], days: ALL_DAYS }]);
    expect(added.medicines).toHaveLength(3);
    expect(added.reminders[3].medicineId).toBe(added.medicines[2].id);
  });

  it("formats times and days", () => {
    expect(timeLabel("08:00")).toBe("8:00 AM");
    expect(timeLabel("00:05")).toBe("12:05 AM");
    expect(timeLabel("14:30")).toBe("2:30 PM");
    expect(daysLabel(ALL_DAYS)).toBe("Every day");
    expect(daysLabel([3, 1])).toBe("Mon, Wed");
  });

  it("finds occurrences that are due today", () => {
    const list = [
      { id: "a", type: "walk", label: "Walk", times: ["07:00", "18:00"], days: [1] },
      { id: "b", type: "medicine", label: "BP", times: ["08:00"], days: ALL_DAYS },
      { id: "c", type: "appointment", label: "Doctor", times: ["10:00"], days: ALL_DAYS, date: "2026-12-01" },
    ];
    const at = new Date(2026, 10, 30, 9, 0); // Monday 09:00
    const due = occurrencesDue(list, at, "2026-11-30", 1).map((d) => d.key);
    expect(due).toEqual(["a@07:00", "b@08:00"]);
    expect(occurrencesDue(list, at, "2026-11-30", 2).map((d) => d.key)).toEqual(["b@08:00"]);
    expect(occurrencesDue(list, new Date(2026, 11, 1, 10, 0), "2026-12-01", 2).map((d) => d.key)).toContain("c@10:00");
  });
});
