import { describe, it, expect } from "vitest";
import { thresholdFor, worthSending, MIN_THRESHOLD, MAX_THRESHOLD } from "../../web/src/speech/vad.js";

describe("voice detection threshold", () => {
  it("follows the room's noise floor, within limits", () => {
    expect(thresholdFor(0)).toBe(MIN_THRESHOLD);
    expect(thresholdFor(NaN)).toBe(MIN_THRESHOLD);
    expect(thresholdFor(0.001)).toBe(MIN_THRESHOLD); // quiet room: soft voices count
    expect(thresholdFor(0.004)).toBeCloseTo(0.012);
    expect(thresholdFor(0.05)).toBe(MAX_THRESHOLD); // noisy room: never above the old fixed value
  });

  it("still sends a soft answer that the level check missed, but not a silent room", () => {
    expect(worthSending({ peak: 0.015, noiseFloor: 0.002 })).toBe(true);
    expect(worthSending({ peak: 0.004, noiseFloor: 0.002 })).toBe(false);
    expect(worthSending({ peak: 0.012, noiseFloor: 0.01 })).toBe(false);
    expect(worthSending({ peak: NaN, noiseFloor: 0 })).toBe(false);
  });
});
