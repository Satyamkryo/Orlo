import { describe, it, expect } from "vitest";
import { buildSummary } from "../src/lib/summary.js";

const profile = { parentCallName: "Maa" };

describe("buildSummary", () => {
  it("describes a single-medicine day like the spec example", () => {
    const record = {
      medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }],
      meal: "a little rice",
      ateWell: false,
      wentOut: false,
      pain: [{ bodyPart: "knee", words: "my knee was hurting" }],
    };
    expect(buildSummary(record, profile)).toBe(
      "Maa took her BP tablet. Ate a little rice. Did not go out. Mentioned knee pain."
    );
  });

  it("joins two taken medicines", () => {
    const record = {
      medicines: [
        { id: "m1", name: "BP tablet", taken: "yes" },
        { id: "m2", name: "Sugar tablet", taken: "yes" },
      ],
      meal: "rice and dal",
      wentOut: true,
      pain: [],
    };
    expect(buildSummary(record, profile)).toBe(
      "Maa took her BP tablet and Sugar tablet. Ate rice and dal. Went out."
    );
  });

  it("calls out a missed medicine but still notes the taken one", () => {
    const record = {
      medicines: [
        { id: "m1", name: "BP tablet", taken: "no" },
        { id: "m2", name: "Sugar tablet", taken: "yes" },
      ],
      meal: "rice and dal",
      wentOut: true,
      pain: [],
    };
    expect(buildSummary(record, profile)).toBe(
      "Maa missed her BP tablet. Took her Sugar tablet. Ate rice and dal. Went out."
    );
  });

  it("handles no medicines and unknowns without crashing", () => {
    expect(buildSummary({ medicines: [] }, profile)).toBe("Maa has no medicines to take.");
    expect(buildSummary({}, {})).toBe("Maa has no medicines to take.");
  });
});

describe("a later talk of the day", () => {
  it("says nothing about medicines when it did not ask about them", async () => {
    const { buildSummary } = await import("../src/lib/summary.js");
    const profile = { parentCallName: "Maa", medicines: [{ id: "m1", name: "BP tablet" }] };
    expect(buildSummary({ medicines: [], meal: "dal and rice", wentOut: true }, profile)).toBe("Ate dal and rice. Went out.");
  });
});
