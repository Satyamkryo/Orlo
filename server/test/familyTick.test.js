import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const at = (x) => new Date(x + '+05:30');

describe("family push tick (roles, once-only, daily)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-family-"));
  let pushTick;
  let writeDbAtomic;
  let readDb;

  const LOVED = { endpoint: "https://fcm.googleapis.com/fcm/send/loved", keys: { p256dh: "x", auth: "y" }, role: "lovedOne", text: {} };
  const FAMILY = { endpoint: "https://fcm.googleapis.com/fcm/send/family", keys: { p256dh: "x", auth: "y" }, role: "family", text: {} };
  const MED = { id: "r1", type: "medicine", label: "BP tablet", times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" };

  beforeAll(async () => {
    process.env.DATA_DIR = tmp;
    ({ pushTick } = await import("../src/lib/push.js"));
    ({ writeDbAtomic, readDb } = await import("../src/lib/store.js"));
  });
  afterAll(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  async function seed({ checkin = true, asked = false } = {}) {
    const profile = {
      parentCallName: "Maa",
      childName: "Rahul",
      childPhone: "+910000000000",
      language: "en-IN",
      checkinTime: "08:00",
      familyUpdateTime: "20:00",
      medicines: [{ id: "m1", name: "BP tablet", dose: "1", time: "08:00" }],
      reminders: [MED],
    };
    const record = {
      medicines: [{ id: "m1", name: "BP tablet", taken: "yes" }],
      meal: "rice and dal",
      ateWell: true,
      wentOut: true,
      metPeople: true,
      pain: [],
      mood: "ok",
      urgent: true,
      urgentWords: ["fell"],
      flags: { scam: true },
      ...(asked ? { askedQuestions: ["Can I take two tablets?"], requests: ["Call Rahul"] } : {}),
    };
    await writeDbAtomic({
      profile,
      pushSubscriptions: [LOVED, FAMILY],
      familyPushSent: [],
      pushSent: [],
      reminderLog: [],
      checkins: checkin
        ? [{ id: "c_today", date: "2026-11-28", startedAt: "2026-11-28T08:00:00+05:30", completedAt: "2026-11-28T08:02:00+05:30", language: "en-IN", turns: [], record, summary: "Maa took her BP tablet.", signals: { safetyConcern: 0.1 } }]
        : [],
    });
  }

  it("rings reminders only on loved-one phones and alerts only on family phones, once each", async () => {
    await seed();
    const got = [];
    const send = async (sub, payload) => got.push({ endpoint: sub.endpoint, payload });
    // 08:05: the 08:00 medicine is pending (rings the loved one's phone) and the
    // urgent+scam check-in is unsent (rings the family's phone).
    const r1 = await pushTick({ now: at("2026-11-28T08:05:00"), send });
    const lovedPayloads = got.filter((g) => g.endpoint.includes("/loved"));
    const familyPayloads = got.filter((g) => g.endpoint.includes("/family"));
    expect(lovedPayloads.length).toBeGreaterThan(0);
    expect(lovedPayloads.every((g) => g.payload.reminderId === "r1")).toBe(true);
    expect(familyPayloads.length).toBeGreaterThan(0);
    expect(familyPayloads.every((g) => g.payload.url === "/family")).toBe(true);
    expect(familyPayloads.map((g) => g.payload.tag).join(",")).toContain("scam");
    expect(r1.familySent).toBeGreaterThan(0);
    // Once-only: the next tick sends nothing new.
    got.length = 0;
    const r2 = await pushTick({ now: at("2026-11-28T08:06:00"), send });
    expect(got).toHaveLength(0);
    expect(r2).toMatchObject({ rang: 0, sent: 0, familySent: 0 });
    expect((await readDb()).familyPushSent.length).toBeGreaterThan(0);
    // 10:30: the 08:00 medicine is now missed, so the family gets a missed-medicine alert.
    got.length = 0;
    const r3 = await pushTick({ now: at("2026-11-28T10:30:00"), send });
    expect(r3.familySent).toBeGreaterThan(0);
    expect(got.filter((g) => g.endpoint.includes("/loved"))).toHaveLength(0);
    expect(got.filter((g) => g.endpoint.includes("/family")).every((g) => g.payload.url === "/family")).toBe(true);
  });

  it("sends the daily update after the family time, with and without a check-in", async () => {
    await seed({ checkin: true, asked: true });
    const got = [];
    const send = async (sub, payload) => got.push({ endpoint: sub.endpoint, payload });
    await pushTick({ now: at("2026-11-28T20:30:00"), send });
    const daily = got.filter((g) => g.endpoint.includes("/family") && String(g.payload.tag || "").startsWith("daily@"));
    expect(daily).toHaveLength(1);
    expect(daily[0].payload.body).toContain("Maa took her BP tablet");
    expect(daily[0].payload.body).toContain("Can I take two tablets?");

    await seed({ checkin: false });
    got.length = 0;
    await pushTick({ now: at("2026-11-28T20:30:00"), send });
    const daily2 = got.filter((g) => String(g.payload.tag || "").startsWith("daily@"));
    expect(daily2).toHaveLength(1);
    expect(daily2[0].payload.body).toBe("Maa hasn't talked with Orlo today.");
  });
});
