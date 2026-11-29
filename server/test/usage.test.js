import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readUsage, recordCall, canCall } from "../src/lib/usage.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-usage-"));
process.env.DATA_DIR = tmp;

beforeEach(async () => {
  try {
    await fs.promises.rm(path.join(tmp, "usage.json"), { force: true });
  } catch {
    // ignore
  }
});

describe("usage counter", () => {
  it("increments and persists the count for today", async () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    expect(await readUsage(now)).toEqual({ date: "2026-11-28", calls: 0 });
    await recordCall(now);
    await recordCall(now);
    expect(await readUsage(now)).toEqual({ date: "2026-11-28", calls: 2 });
  });

  it("resets on a new Asia/Kolkata date", async () => {
    await recordCall(new Date("2026-11-28T23:30:00+05:30"));
    expect(await readUsage(new Date("2026-11-28T23:30:00+05:30"))).toEqual({
      date: "2026-11-28",
      calls: 1,
    });
    expect(await readUsage(new Date("2026-11-29T00:30:00+05:30"))).toEqual({
      date: "2026-11-29",
      calls: 0,
    });
  });

  it("blocks at the limit but empty/zero limits mean no limit", async () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    expect(await canCall(2, now)).toBe(true);
    await recordCall(now);
    await recordCall(now);
    expect(await canCall(2, now)).toBe(false);
    expect(await canCall(0, now)).toBe(true);
    expect(await canCall("", now)).toBe(true);
    expect(await canCall(undefined, now)).toBe(true);
  });
});
