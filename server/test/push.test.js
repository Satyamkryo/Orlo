import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cleanSubscription, cleanText, toRing, ringKey, buildPayload, pruneSent } from "../src/lib/pushPlan.js";
import { pushTick } from "../src/lib/push.js";
import { createApp } from "../src/index.js";
import { writeDbAtomic, readDb, updateDb } from "../src/lib/store.js";
import { buildEmptyDb, defaultProfile } from "../src/lib/seed.js";
import { applyAck } from "../src/lib/reminders.js";

const at = (s) => new Date(`${s}+05:30`);
const SUB = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
};
const WALK = { id: "w1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" };

describe("push subscriptions", () => {
  it("keeps only real push services over https", () => {
    expect(cleanSubscription(SUB)).toEqual(SUB);
    expect(cleanSubscription({ ...SUB, endpoint: "https://web.push.apple.com/QH" })).not.toBeNull();
    expect(cleanSubscription({ ...SUB, endpoint: "https://wns2-par02p.notify.windows.com/w/?token=x" })).not.toBeNull();
    expect(cleanSubscription({ ...SUB, endpoint: "http://fcm.googleapis.com/fcm/send/abc" })).toBeNull();
    expect(cleanSubscription({ ...SUB, endpoint: "https://169.254.169.254/latest" })).toBeNull();
    expect(cleanSubscription({ ...SUB, endpoint: "https://fcm.googleapis.com.evil.example/x" })).toBeNull();
    expect(cleanSubscription({ ...SUB, keys: { p256dh: "a b", auth: "x" } })).toBeNull();
    expect(cleanSubscription(null)).toBeNull();
  });

  it("falls back to English words when the app sends none", () => {
    expect(cleanText(undefined)).toMatchObject({ done: "Done", later: "Later" });
    expect(cleanText({ reminder: "{parent}, आपकी {label} का समय हो गया है।", done: "हो गया" }).done).toBe("हो गया");
  });
});

describe("what rings", () => {
  const due = { key: "w1@2026-11-30@18:00", reminderId: "w1", date: "2026-11-30", time: "18:00", label: "Evening walk", type: "walk", snoozes: 0 };

  it("rings each occurrence once, and again after each Later", () => {
    expect(toRing([due], [])).toHaveLength(1);
    expect(toRing([due], [ringKey(due)])).toHaveLength(0);
    expect(toRing([{ ...due, snoozes: 1 }], [ringKey(due)])).toHaveLength(1);
  });

  it("writes the notification in the loved one's words", () => {
    const p = buildPayload(due, { reminder: "{parent}, आपकी {label} का समय हो गया है।", done: "हो गया", later: "बाद में" }, "Maa");
    expect(p).toMatchObject({ title: "Orlo", body: "Maa, आपकी Evening walk का समय हो गया है।", tag: due.key, reminderId: "w1", done: "हो गया", later: "बाद में", canSnooze: true });
    expect(buildPayload(due, null, "").body).toBe("it's time for your Evening walk.");
    expect(buildPayload({ ...due, snoozes: 3 }, null, "Maa").canSnooze).toBe(false);
  });

  it("forgets ring keys older than yesterday", () => {
    expect(pruneSent(["w1@2026-11-28@18:00#0", "w1@2026-11-29@18:00#0", "w1@2026-11-30@18:00#1"], "2026-11-30", "2026-11-29")).toHaveLength(2);
  });
});

describe("push API and the ring loop", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-push-"));
  let server;
  let base;
  beforeAll(async () => {
    process.env.DATA_DIR = tmp;
    const WATER = { id: "w2", type: "water", label: "Water", times: ["07:00"], days: [0, 1, 2, 3, 4, 5, 6], since: "2099-01-01" };
    const profile = { ...defaultProfile(), parentCallName: "Maa", reminders: [WALK, WATER] };
    await writeDbAtomic({ ...buildEmptyDb(), profile, state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const post = (p, body) => fetch(`${base}${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  it("gives a public key with no .env and keeps the private key out of the API", async () => {
    const body = await (await fetch(`${base}/api/push/key`)).json();
    expect(body.enabled).toBe(true);
    expect(body.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect(JSON.stringify(body)).not.toMatch(/private/i);
    const again = await (await fetch(`${base}/api/push/key`)).json();
    expect(again.publicKey).toBe(body.publicKey);
    expect(fs.existsSync(path.join(tmp, "vapid.json"))).toBe(true);
  });

  it("saves a phone once, refuses bad ones, and reports only a count", async () => {
    expect((await post("/api/push/subscribe", { subscription: { ...SUB, endpoint: "https://evil.example/x" } })).status).toBe(400);
    expect((await post("/api/push/test", {})).status).toBe(404);
    expect((await post("/api/push/subscribe", { subscription: SUB, lang: "hi-IN", text: { done: "हो गया" } })).status).toBe(200);
    expect((await post("/api/push/subscribe", { subscription: SUB, lang: "hi-IN" })).status).toBe(200);
    const status = await (await fetch(`${base}/api/push/status`)).json();
    expect(status).toMatchObject({ enabled: true, devices: 1, lovedOneDevices: 1, familyDevices: 0 });
    const db = await readDb();
    expect(db.pushSubscriptions[0]).toMatchObject({ endpoint: SUB.endpoint, lang: "hi-IN" });
  });

  it("rings a due reminder once, again after Later, and not once done", async () => {
    const sent = [];
    const send = async (sub, payload) => sent.push({ endpoint: sub.endpoint, payload });
    expect((await pushTick({ now: at("2026-11-30T17:55:00"), send })).rang).toBe(0);
    expect((await pushTick({ now: at("2026-11-30T18:01:00"), send })).rang).toBe(1);
    expect(sent[0].payload).toMatchObject({ reminderId: "w1", date: "2026-11-30", time: "18:00", body: "Maa, it's time for your Evening walk." });
    expect((await pushTick({ now: at("2026-11-30T18:02:00"), send })).rang).toBe(0);

    await updateDb((cur) => ({ ...cur, reminderLog: applyAck(cur.reminderLog || [], { reminderId: "w1", date: "2026-11-30", time: "18:00", status: "later" }, at("2026-11-30T18:03:00")) }));
    expect((await pushTick({ now: at("2026-11-30T18:10:00"), send })).rang).toBe(0); // still snoozed
    expect((await pushTick({ now: at("2026-11-30T18:19:00"), send })).rang).toBe(1);

    await updateDb((cur) => ({ ...cur, reminderLog: applyAck(cur.reminderLog || [], { reminderId: "w1", date: "2026-11-30", time: "18:00", status: "done" }, at("2026-11-30T18:20:00")) }));
    expect((await pushTick({ now: at("2026-11-30T18:40:00"), send })).rang).toBe(0);
    expect(sent).toHaveLength(2);
  });

  it("drops a phone the push service says is gone", async () => {
    const gone = async () => {
      const err = new Error("gone");
      err.statusCode = 410;
      throw err;
    };
    await pushTick({ now: at("2026-12-01T18:01:00"), send: gone });
    expect((await readDb()).pushSubscriptions).toHaveLength(0);
  });

  it("logs Done and Later from the notification as via: notification", async () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const r = await post("/api/reminders/w2/ack", { date: today, time: "07:00", status: "later", via: "notification" });
    expect(r.status).toBe(200);
    const entry = (await readDb()).reminderLog.find((e) => e.reminderId === "w2" && e.date === today);
    expect(entry.via).toBe("notification");
  });
});
