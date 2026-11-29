import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/index.js";
import { writeDbAtomic } from "../src/lib/store.js";
import { buildEmptyDb, defaultProfile } from "../src/lib/seed.js";
import { validateReminders, normalizeReminders } from "../src/lib/reminderOptions.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-reminders-"));
process.env.DATA_DIR = tmp;

let server;
let base;
beforeAll(async () => {
  await writeDbAtomic(buildEmptyDb());
  await new Promise((resolve) => {
    server = createApp().listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const put = async (body) => {
  const res = await fetch(`${base}/api/profile`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const walk = { id: "r2", type: "walk", label: " Evening walk ", times: ["18:00", "07:30", "18:00"], days: [3, 1] };

describe("reminders on the profile", () => {
  it("validates type, times, days and ids", () => {
    expect(validateReminders(undefined)).toBeNull();
    expect(validateReminders([walk])).toBeNull();
    expect(validateReminders("x")).toMatch(/array/);
    expect(validateReminders([{ ...walk, type: "nap" }])).toMatch(/type/);
    expect(validateReminders([{ ...walk, times: [] }])).toMatch(/times/);
    expect(validateReminders([{ ...walk, times: ["8am"] }])).toMatch(/times/);
    expect(validateReminders([{ ...walk, days: [7] }])).toMatch(/days/);
    expect(validateReminders([walk, walk])).toMatch(/duplicated/);
    expect(validateReminders(Array.from({ length: 21 }, (_, i) => ({ ...walk, id: `r${i}` })))).toMatch(/at most/);
  });

  it("normalises labels, times and days", () => {
    const [r] = normalizeReminders([walk]);
    expect(r).toEqual({ id: "r2", type: "walk", label: "Evening walk", times: ["07:30", "18:00"], days: [1, 3] });
  });

  it("saves reminders next to medicines and returns them", async () => {
    const saved = await put({ ...defaultProfile(), reminders: [walk] });
    expect(saved.status).toBe(200);
    expect(saved.body.reminders).toHaveLength(1);
    const got = await (await fetch(`${base}/api/profile`)).json();
    expect(got.reminders[0].label).toBe("Evening walk");
    expect(got.medicines).toEqual(defaultProfile().medicines);
  });

  it("rejects a bad reminder with BAD_REQUEST and builds reminders from medicines when none are sent", async () => {
    const bad = await put({ ...defaultProfile(), reminders: [{ ...walk, type: "nap" }] });
    expect(bad.status).toBe(400);
    const { reminders: _none, ...bare } = defaultProfile();
    const plain = await put(bare);
    expect(plain.status).toBe(200);
    expect(plain.body.reminders.map((r) => [r.type, r.label, r.medicineId])).toEqual([
      ["medicine", "BP tablet", "m1"],
      ["medicine", "Sugar tablet", "m2"],
    ]);
    expect(plain.body.reminders.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.since))).toBe(true);
  });
});
