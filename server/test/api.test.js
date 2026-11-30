import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/index.js";
import { loadOrSeed } from "../src/lib/store.js";
import { buildSeedDb } from "../src/lib/seed.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-api-"));
process.env.DATA_DIR = tmp;

let server;
let base;

beforeAll(async () => {
  await loadOrSeed(() => buildSeedDb(new Date()));
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function get(p) {
  const res = await fetch(base + p);
  return { status: res.status, body: await res.json() };
}

describe("family read APIs", () => {
  it("GET /api/profile returns the seeded profile", async () => {
    const { status, body } = await get("/api/profile");
    expect(status).toBe(200);
    expect(body.parentCallName).toBe("Maa");
    expect(body.medicines).toHaveLength(2);
  });

  it("PUT /api/profile rejects bad input with BAD_REQUEST", async () => {
    const badBodies = [
      { parentName: "", parentCallName: "Maa", childName: "R", childPhone: "+1", language: "hi-IN", checkinTime: "08:00", medicines: [] },
      { parentName: "S", parentCallName: "M", childName: "R", childPhone: "+1", language: "xx-YY", checkinTime: "08:00", medicines: [] },
      { parentName: "S", parentCallName: "M", childName: "R", childPhone: "+1", language: "hi-IN", checkinTime: "8am", medicines: [] },
      { parentName: "S", parentCallName: "M", childName: "R", childPhone: "+1", language: "hi-IN", checkinTime: "08:00", medicines: [{ id: "m1", name: "", time: "08:00" }] },
    ];
    for (const b of badBodies) {
      const res = await fetch(base + "/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(b),
      });
      expect(res.status).toBe(400);
      const err = await res.json();
      expect(err.error.code).toBe("BAD_REQUEST");
    }
  });

  it("PUT /api/profile saves and GET reflects it", async () => {
    const next = {
      parentName: "Sarojini",
      parentCallName: "Amma",
      childName: "Rahul",
      childPhone: "+910000000000",
      language: "ta-IN",
      checkinTime: "07:30",
      medicines: [{ id: "m1", name: "BP tablet", dose: "1 tablet", time: "07:30" }],
    };
    const res = await fetch(base + "/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    });
    expect(res.status).toBe(200);
    // No reminders sent: one is built per medicine, tracked from today.
    expect(await res.json()).toEqual({
      ...next,
      parentPhone: null,
      familyUpdateTime: "20:00",
      relationshipOther: null,
      situationOther: null,
      relationship: null,
      situations: [],
      reminders: [expect.objectContaining({ id: "med_m1", type: "medicine", label: "BP tablet", times: ["07:30"], medicineId: "m1", since: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })],
    });

    const { body } = await get("/api/profile");
    expect(body.parentCallName).toBe("Amma");
    expect(body.language).toBe("ta-IN");

    // Restore seed profile for the other tests
    const seed = buildSeedDb(new Date());
    const back = await fetch(base + "/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(seed.profile),
    });
    expect(back.status).toBe(200);
  });

  it("GET /api/checkins returns newest first and honors limit", async () => {
    const { status, body } = await get("/api/checkins?limit=5");
    expect(status).toBe(200);
    expect(body.checkins).toHaveLength(5);
    const dates = body.checkins.map((c) => c.date);
    expect([...dates].sort().reverse()).toEqual(dates);

    const bad = await fetch(base + "/api/checkins?limit=nope");
    expect(bad.status).toBe(400);
  });

  it("GET /api/checkins/:id returns one day or 404", async () => {
    const list = await get("/api/checkins?limit=1");
    const id = list.body.checkins[0].id;
    const one = await get(`/api/checkins/${id}`);
    expect(one.status).toBe(200);
    expect(one.body.checkin.id).toBe(id);
    expect(one.body.checkin.record).toBeDefined();

    const missing = await get("/api/checkins/does-not-exist");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });

  it("GET /api/summary includes today, alerts and a 30-day series", async () => {
    const { status, body } = await get("/api/summary");
    expect(status).toBe(200);
    expect(body.today).toBeDefined();
    expect(body.series).toHaveLength(30);
    const types = body.alerts.map((a) => a.type);
    for (const t of ["pain_repeating", "not_going_out", "eating_less", "speaking_less", "loneliness"]) {
      expect(types).toContain(t);
    }
    for (const a of body.alerts) {
      expect(a.evidence.count).toBeDefined();
      expect(a.evidence.window).toBeDefined();
    }
  });

  it("POST /api/checkins saves with a server-computed record and summary", async () => {
    const input = {
      startedAt: "2026-11-28T08:00:00+05:30",
      completedAt: "2026-11-28T08:02:00+05:30",
      language: "hi-IN",
      speechProvider: "browser",
      turns: [
        { questionId: "ask_med", medicineId: "m1", medicineName: "BP tablet", prompt: "?", transcript: "Yes, took it", inputMethod: "button", retries: 0, replySeconds: 3 },
        { questionId: "ask_meal", prompt: "?", transcript: "Had rice and dal", inputMethod: "voice", retries: 0, replySeconds: 5 },
        { questionId: "ask_outing", prompt: "?", transcript: "No, stayed home", inputMethod: "voice", retries: 0, replySeconds: 4 },
        { questionId: "ask_anything", prompt: "?", transcript: "Nothing else", inputMethod: "typed", retries: 0, replySeconds: 2 },
      ],
    };
    const res = await fetch(base + "/api/checkins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(res.status).toBe(201);
    const { checkin } = await res.json();
    expect(checkin.id).toMatch(/^c_20261128_/);
    expect(checkin.date).toBe("2026-11-28");
    expect(checkin.record.medicines).toEqual([{ id: "m1", name: "BP tablet", taken: "yes" }]);
    expect(checkin.summary).toMatch(/took her BP tablet/);

    const badLang = await fetch(base + "/api/checkins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, language: "xx-YY" }),
    });
    expect(badLang.status).toBe(400);

    const noTurns = await fetch(base + "/api/checkins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, turns: [] }),
    });
    expect(noTurns.status).toBe(400);

    const badTaken = await fetch(base + "/api/checkins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, turns: [{ ...input.turns[0], taken: "maybe" }] }),
    });
    expect(badTaken.status).toBe(400);
  });

  it("saves an urgent check-in at once, then updates the same check-in", async () => {
    const send = (method, url, body) =>
      fetch(base + url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const now = new Date().toISOString();
    const first = {
      startedAt: now,
      completedAt: now,
      language: "en-IN",
      speechProvider: "browser",
      partial: true,
      turns: [
        { questionId: "ask_med", medicineId: "m1", medicineName: "BP tablet", prompt: "?", transcript: "I fell in the bathroom", inputMethod: "voice", retries: 0, replySeconds: 3 },
      ],
    };
    const before = (await get("/api/checkins?limit=100")).body.checkins.length;

    // 1. Partial save: stored as partial, urgent from the first answer.
    const created = await send("POST", "/api/checkins", first);
    expect(created.status).toBe(201);
    const { checkin } = await created.json();
    expect(checkin.partial).toBe(true);
    expect(checkin.record.urgent).toBe(true);
    expect(checkin.record.urgentWords).toContain("fell");

    // 2. The family dashboard shows the urgent alert straight away.
    const view = (await get("/api/summary")).body;
    expect(view.alerts.map((a) => a.type)).toContain("urgent");
    expect(view.alerts[0].type).toBe("urgent");

    // 3. Finishing updates that check-in: same id, no second one, no longer partial.
    const finished = await send("PUT", `/api/checkins/${checkin.id}`, {
      ...first,
      partial: undefined,
      completedAt: new Date().toISOString(),
      turns: [
        ...first.turns,
        { questionId: "ask_meal", prompt: "?", transcript: "Had rice and dal", inputMethod: "voice", retries: 0, replySeconds: 5 },
        { questionId: "ask_anything", prompt: "?", transcript: "My knee hurts", inputMethod: "voice", retries: 0, replySeconds: 4 },
      ],
    });
    expect(finished.status).toBe(200);
    const updated = (await finished.json()).checkin;
    expect(updated.id).toBe(checkin.id);
    expect(updated.date).toBe(checkin.date);
    expect(updated.startedAt).toBe(checkin.startedAt);
    expect(updated.partial).toBeUndefined();
    expect(updated.turns).toHaveLength(3);
    expect(updated.record.urgent).toBe(true);
    expect(updated.record.meal).toBe("rice and dal");
    expect(updated.record.pain).toHaveLength(1);

    const after = (await get("/api/checkins?limit=100")).body.checkins;
    expect(after).toHaveLength(before + 1);
    expect(after.filter((c) => c.id === checkin.id)).toHaveLength(1);
    expect((await get(`/api/checkins/${checkin.id}`)).body.checkin.partial).toBeUndefined();
    expect((await get("/api/summary")).body.alerts.map((a) => a.type)).toContain("urgent");
  });

  it("PUT /api/checkins/:id rejects unknown ids, bad bodies and demo check-ins", async () => {
    const put = (id, body) =>
      fetch(base + `/api/checkins/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const now = new Date().toISOString();
    const body = {
      startedAt: now,
      completedAt: now,
      language: "en-IN",
      turns: [{ questionId: "ask_meal", prompt: "?", transcript: "Rice", inputMethod: "voice", retries: 0 }],
    };
    const missing = await put("c_20200101_ffff", body);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("NOT_FOUND");

    const demo = (await get("/api/checkins?limit=100")).body.checkins.find((c) => c.isDemo);
    expect(demo).toBeDefined();
    expect((await put(demo.id, body)).status).toBe(400);
    expect((await put(demo.id, { ...body, turns: [] })).status).toBe(400);
  });

  it("GET /api/config reports status flags without keys", async () => {
    const { status, body } = await get("/api/config");
    expect(status).toBe(200);
    expect(body.sarvamEnabled).toBe(false);
    expect(body.sarvamReason).toBe("key_not_set");
    expect(body.sarvamUsage).toBeNull();
    expect(body).not.toHaveProperty("sarvamApiKey");
    expect(JSON.stringify(body)).not.toMatch(/test-key/i);
  });

  it("speech routes return KEY_NOT_SET without a key", async () => {
    const stt = await fetch(base + "/api/stt", { method: "POST" });
    expect(stt.status).toBe(503);
    expect((await stt.json()).error.code).toBe("KEY_NOT_SET");

    const tts = await fetch(base + "/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hello", lang: "hi-IN" }),
    });
    expect(tts.status).toBe(503);
    expect((await tts.json()).error.code).toBe("KEY_NOT_SET");

    const ttsBad = await fetch(base + "/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "", lang: "hi-IN" }),
    });
    expect(ttsBad.status).toBe(400);
  });

  it("GET /api/script serves built-in lines and English fallback", async () => {
    const hi = await get("/api/script?lang=hi-IN");
    expect(hi.status).toBe(200);
    expect(hi.body).toMatchObject({ lang: "hi-IN", source: "builtin" });
    expect(hi.body.lines.greeting).toMatch(/नमस्ते/);

    // Every supported language has built-in lines, spoken keys only.
    const ta = await get("/api/script?lang=ta-IN");
    expect(ta.status).toBe(200);
    expect(ta.body).toMatchObject({ lang: "ta-IN", source: "builtin" });
    expect(ta.body.lines.greeting).toMatch(/வணக்கம்/);
    expect(ta.body.lines.history_link).toBeUndefined();
    expect(ta.body.lines.tap_to_talk).toBeUndefined();

    const other = await get("/api/script?lang=xx-IN");
    expect(other.status).toBe(200);
    expect(other.body).toMatchObject({ lang: "xx-IN", source: "fallback-en" });
    expect(other.body.lines.greeting).toMatch(/Good morning/);
  });
});
