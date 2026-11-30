// The agent's daily agenda (spec 2.23). Pure: the agenda decides WHAT the
// check-in must cover; the model only phrases it.
import { describe, it, expect } from "vitest";
import { buildAgenda, wrapUpEarly, nextUncovered } from "../src/lib/agenda.js";

const day = (offset, base = "2026-11-20") =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(Date.parse(`${base}T09:00:00+05:30`) + offset * 86400000)
  );

const profile = (over = {}) => ({
  parentCallName: "Maa",
  childName: "Rahul",
  language: "hi-IN",
  situations: [],
  medicines: [{ id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" }],
  reminders: [{ id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6] }],
  ...over,
});

const now = () => new Date("2026-11-20T09:00:00+05:30");

describe("buildAgenda", () => {
  it("covers 5-7 items with unique ids, kinds and topics", () => {
    const agenda = buildAgenda({ profile: profile(), history: [], now: now(), pending: [{ reminderId: "r1" }] });
    expect(agenda.length).toBeGreaterThanOrEqual(5);
    expect(agenda.length).toBeLessThanOrEqual(7);
    const ids = agenda.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of agenda) {
      expect(a.id, "id").toBeTruthy();
      expect(a.kind, "kind").toBeTruthy();
      expect(a.topic, "topic").toBeTruthy();
    }
  });

  it("gives every due or missed reminder its own item (medicines keep theirs too)", () => {
    const p = profile({
      medicines: [
        { id: "m1", name: "BP tablet", time: "08:00" },
        { id: "m2", name: "Sugar tablet", time: "20:00" },
      ],
      reminders: [
        { id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6] },
        { id: "r2", type: "water", label: "Water", times: ["10:00"], days: [0, 1, 2, 3, 4, 5, 6] },
      ],
    });
    const agenda = buildAgenda({ profile: p, history: [], now: now(), pending: [{ reminderId: "r1" }, { reminderId: "r2" }] });
    const reminderItems = agenda.filter((a) => a.kind === "reminder");
    expect(reminderItems.map((a) => a.reminderId).sort()).toEqual(["r1", "r2"]);
    expect(agenda.filter((a) => a.kind === "medicine").map((a) => a.medicineId).sort()).toEqual(["m1", "m2"]);
  });

  it("skips a topic asked in the last 2 days, and asks it again after its cooldown", () => {
    const p = profile({ medicines: [], reminders: [] });
    const asked = (date, ids) => ({ id: `c_${date}`, date, turns: ids.map((questionId) => ({ questionId, transcript: "ok" })) });
    // Everything excludable was asked yesterday except wb_enjoy (4 days ago, cooldown 3 passed).
    const history = [
      asked(day(-4), ["wb_enjoy"]),
      asked(day(-1), ["wb_lonely", "wb_worry", "wb_energy", "wb_laugh"]),
    ];
    const agenda = buildAgenda({ profile: p, history, now: now() });
    const ids = agenda.map((a) => a.id);
    expect(ids).toContain("wb_enjoy");
    for (const id of ["wb_lonely", "wb_worry", "wb_energy", "wb_laugh"]) {
      expect(ids, id).not.toContain(id);
    }
  });

  it("keeps the closing question last so the check-in can end", () => {
    const agenda = buildAgenda({ profile: profile(), history: [], now: now(), pending: [] });
    expect(agenda.at(-1).id).toBe("ask_anything");
  });
});

describe("nextUncovered", () => {
  const agenda = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("returns the first item not yet covered", () => {
    expect(nextUncovered(agenda, [], null)).toBe("a");
    expect(nextUncovered(agenda, ["a"], "a")).toBe("b");
    expect(nextUncovered(agenda, ["a", "b", "c"], "c")).toBeNull();
  });
});

describe("wrapUpEarly", () => {
  it("wraps up only when the last two replies are both very short", () => {
    expect(wrapUpEarly([])).toBe(false);
    expect(wrapUpEarly([{ transcript: "ok" }])).toBe(false);
    expect(wrapUpEarly([{ transcript: "le li" }, { transcript: "theek hai" }])).toBe(true);
    expect(wrapUpEarly([{ transcript: "" }, { transcript: "ok" }])).toBe(false);
    expect(wrapUpEarly([{ transcript: "haan le li" }, { transcript: "I went to the temple with my neighbour" }])).toBe(false);
  });
});
