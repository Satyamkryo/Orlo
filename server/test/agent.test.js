// The agent conversation endpoints (spec 2.23): /api/agent/plan,
// /api/agent/turn, and the check-in data contract. chat() is mocked at the
// HTTP layer, like the other Sarvam tests.
import { greetingLineId } from "../src/lib/timeOfDay.js";
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-agent-"));
process.env.DATA_DIR = tmp;

const { createApp } = await import("../src/index.js");
const { writeDbAtomic } = await import("../src/lib/store.js");
const { buildEmptyDb } = await import("../src/lib/seed.js");
const { setSarvamFetch } = await import("../src/lib/sarvam.js");
const { config } = await import("../src/config.js");

const profile = {
  parentName: "Sarojini",
  parentCallName: "Maa",
  childName: "Rahul",
  childPhone: "+910000000000",
  language: "en-IN",
  checkinTime: "08:00",
  medicines: [{ id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" }],
  reminders: [{ id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6] }],
  relationship: "mother",
  situations: [],
};

let server;
let base;
let fetchCalls = 0;

const chatReply = (content) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
});

beforeAll(async () => {
  config.sarvamApiKey = "";
  config.dailyCallLimit = 0;
  await writeDbAtomic({ ...buildEmptyDb(), profile, checkins: [], state: { onboarded: true, linked: true, demo: false } });
  server = await new Promise((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
  config.sarvamApiKey = "";
  config.dailyCallLimit = 0;
  fetchCalls = 0;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const post = (path, body) =>
  fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

async function agenda() {
  const res = await post("/api/agent/plan", {});
  expect(res.status).toBe(200);
  return (await res.json()).agenda;
}

describe("POST /api/agent/plan", () => {
  it("works with no key: the agenda from code, bank lines as fallback", async () => {
    setSarvamFetch(async () => {
      fetchCalls += 1;
      throw new Error("must not be called");
    });
    const res = await post("/api/agent/plan", {});
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.agentBy).toBe("fallback");
    expect(body.opening).toBeNull();
    expect(body.questions).toEqual({});
    expect(body.agenda.length).toBeGreaterThanOrEqual(5);
    expect(body.agenda.length).toBeLessThanOrEqual(7);
    for (const a of body.agenda) {
      expect(a.id, "id").toBeTruthy();
      expect(a.kind, "kind").toBeTruthy();
      expect(a.topic, "topic").toBeTruthy();
    }
    expect(fetchCalls).toBe(0);
  });

  it("with a key, phrases one question per agenda item in a single chat call", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async (url, init) => {
      fetchCalls += 1;
      expect(url).toBe("https://api.sarvam.ai/v1/chat/completions");
      const asked = JSON.parse(init.body);
      expect(asked.model).toBeTruthy();
      const user = asked.messages.find((m) => m.role === "user").content;
      // The model only ever sees agenda ids, never free-form power.
      const sys = asked.messages.find((m) => m.role === "system").content;
      expect(sys).toMatch(/NOT a doctor/i);
      const ids = ["ask_med:m1", "ask_meal", "ask_outing"];
      expect(user).toMatch(/ask_med:m1/);
      return chatReply(JSON.stringify({
        opening: "Good morning, Maa.",
        questions: Object.fromEntries(ids.map((id) => [id, `Phrased ${id}?`])),
      }));
    });
    const res = await post("/api/agent/plan", {});
    const body = await res.json();
    expect(body.agentBy).toBe("sarvam");
    expect(body.opening).toBe("Good morning, Maa.");
    for (const a of body.agenda) expect(typeof body.questions[a.id]).toBe("string");
    expect(fetchCalls).toBe(1);
  });

  it("guards the model's lines: too long or naming a disease falls back to bank lines", async () => {
    config.sarvamApiKey = "test-key";
    const long = Array(60).fill("very").join(" ");
    setSarvamFetch(async () => chatReply(JSON.stringify({
      opening: long,
      questions: { ask_meal: "This looks like depression, Maa" },
    })));
    const body = await (await post("/api/agent/plan", {})).json();
    expect(body.agentBy).toBe("sarvam");
    // The greeting fallback is the reviewed bank line, not the model's ramble.
    expect(body.opening).toBe({ greeting: "Good morning, Maa.", greeting_afternoon: "Good afternoon, Maa.", greeting_evening: "Good evening, Maa." }[greetingLineId()]);
    expect(body.questions.ask_meal).toBe("What did you eat last night?");
  });

  it("falls back silently when the model fails or the cap is reached", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => {
      fetchCalls += 1;
      return { ok: false, status: 500, json: async () => ({}) };
    });
    expect((await (await post("/api/agent/plan", {})).json()).agentBy).toBe("fallback");

    const { recordCall, readUsage } = await import("../src/lib/usage.js");
    await recordCall();
    config.dailyCallLimit = (await readUsage()).calls;
    fetchCalls = 0;
    setSarvamFetch(async () => {
      fetchCalls += 1;
      throw new Error("must not be called");
    });
    const capped = await (await post("/api/agent/plan", {})).json();
    expect(capped.agentBy).toBe("fallback");
    expect(capped.agenda.length).toBeGreaterThanOrEqual(5);
    expect(fetchCalls).toBe(0);
  });
});

describe("POST /api/agent/turn", () => {
  const turn = (agenda, extra = {}) => post("/api/agent/turn", {
    agendaId: agenda[1].id,
    agenda,
    transcript: "I slept well.",
    englishTranscript: "I slept well.",
    history: [],
    covered: [],
    ...extra,
  });

  it("rejects bad bodies", async () => {
    const good = await agenda();
    expect((await post("/api/agent/turn", { agenda: good })).status).toBe(400);
    expect((await post("/api/agent/turn", { agenda: [{ id: "x" }], transcript: "hi" })).status).toBe(400);
  });

  it.each([
    "answer", "medical_question", "small_talk", "live_facts", "request",
    "lonely_wants_to_talk", "confused", "wants_stop", "off_role",
  ])("passes kind %s through with validated covers and next", async (kind) => {
    config.sarvamApiKey = "test-key";
    const items = await agenda();
    const current = items[1].id;
    const upcoming = items[2].id;
    setSarvamFetch(async () => chatReply(JSON.stringify({
      kind, say: "That sounds nice, Maa.", covers: [current], next: upcoming, done: false,
    })));
    const body = await (await turn(items)).json();
    expect(body.kind).toBe(kind);
    expect(body.say).toBe("That sounds nice, Maa.");
    expect(body.covers).toContain(current);
    expect(body.next).toBe(upcoming);
    expect(body.done).toBe(false);
    expect(body.showCall).toBe(false);
    expect(body.flags).toEqual({});
  });

  it("marks a call request so the family phone can ring", async () => {
    config.sarvamApiKey = "test-key";
    const items = await agenda();
    setSarvamFetch(async () => chatReply(JSON.stringify({
      kind: "request", say: "I will ask Rahul to call you.", covers: [items[1].id], next: items[2].id, done: false, showCall: true,
    })));
    const body = await (await turn(items)).json();
    expect(body.kind).toBe("request");
    expect(body.showCall).toBe(true);
  });

  it("detects scam words with no model call and asks for an immediate save", async () => {
    const items = await agenda();
    setSarvamFetch(async () => {
      fetchCalls += 1;
      throw new Error("must not be called");
    });
    const body = await (
      await turn(items, { transcript: "Someone called asking for money and asked for my OTP" })
    ).json();
    expect(body.kind).toBe("scam");
    expect(body.line).toBe("scam");
    expect(body.flags.scam).toBe(true);
    expect(body.saveNow).toBe(true);
    expect(body.say).toMatch(/don't share/);
    expect(fetchCalls).toBe(0);
  });

  it("keeps the urgent and safety paths even when the server re-checks", async () => {
    const items = await agenda();
    setSarvamFetch(async () => {
      fetchCalls += 1;
      throw new Error("must not be called");
    });
    const urgent = await (await turn(items, { transcript: "I fell down in the kitchen" })).json();
    expect(urgent.flags.urgent).toBe(true);
    expect(urgent.line).toBe("urgent");
    const safety = await (await turn(items, { transcript: "I want to die" })).json();
    expect(safety.flags.safety).toBe(true);
    expect(safety.line).toBe("safety");
    const medical = await (await turn(items, { transcript: "can I take two tablets today" })).json();
    expect(medical.kind).toBe("medical_question");
    expect(medical.line).toBe("medical");
    expect(fetchCalls).toBe(0);
  });

  it("guards the model's reply and returns the safe line instead", async () => {
    config.sarvamApiKey = "test-key";
    const items = await agenda();
    setSarvamFetch(async () => chatReply(JSON.stringify({
      kind: "answer", say: "Take 2 tablets after food, Maa", covers: [items[1].id], next: null, done: true,
    })));
    const body = await (await turn(items)).json();
    expect(body.say).not.toMatch(/2 tablets/);
    expect(typeof body.say).toBe("string");
  });

  it("returns the fallback when the model fails or invents a kind", async () => {
    config.sarvamApiKey = "test-key";
    const items = await agenda();
    setSarvamFetch(async () => {
      throw new Error("down");
    });
    expect(await (await turn(items)).json()).toEqual({ fallback: true });
    setSarvamFetch(async () => chatReply(JSON.stringify({ kind: "diagnose", say: "hello" })));
    expect(await (await turn(items)).json()).toEqual({ fallback: true });
  });
});

describe("the check-in data contract", () => {
  const checkinBody = (extra = {}) => ({
    startedAt: "2026-11-20T08:00:00+05:30",
    completedAt: "2026-11-20T08:02:00+05:30",
    language: "en-IN",
    speechProvider: "browser",
    turns: [{ questionId: "ask_meal", prompt: "What did you eat?", transcript: "rice and dal", inputMethod: "typed" }],
    ...extra,
  });

  it("the no-key path is unchanged: defaults with no agent fields", async () => {
    const res = await post("/api/checkins", checkinBody());
    expect(res.status).toBe(201);
    const { checkin } = await res.json();
    expect(checkin.agenda).toEqual([]);
    expect(checkin.covered).toEqual([]);
    expect(checkin.agentBy).toBe("fallback");
    expect(checkin.record.askedQuestions).toEqual([]);
    expect(checkin.record.requests).toEqual([]);
    expect(checkin.record.flags).toEqual({});
  });

  it("stores the agent contract: agenda, covered, agentBy, asked, requests, scam", async () => {
    const items = await agenda();
    const res = await post("/api/checkins", checkinBody({
      agenda: items.slice(0, 3),
      covered: [items[0].id, "nope"],
      agentBy: "sarvam",
      askedQuestions: [{ text: "can I take two tablets", english: "can I take two tablets" }],
      requests: [{ text: "call my son", english: "call my son" }],
      flags: { scam: true },
    }));
    expect(res.status).toBe(201);
    const { checkin } = await res.json();
    expect(checkin.agenda).toHaveLength(3);
    expect(checkin.covered).toEqual([items[0].id]);
    expect(checkin.agentBy).toBe("sarvam");
    expect(checkin.record.askedQuestions.map((q) => q.text)).toContain("can I take two tablets");
    expect(checkin.record.requests.map((q) => q.text)).toContain("call my son");
    expect(checkin.record.flags.scam).toBe(true);
  });

  it("rejects bad agent fields", async () => {
    expect((await post("/api/checkins", checkinBody({ agentBy: "prism" }))).status).toBe(400);
    expect((await post("/api/checkins", checkinBody({ covered: "ask_meal" }))).status).toBe(400);
    expect((await post("/api/checkins", checkinBody({ flags: { scam: "yes" } }))).status).toBe(400);
  });
});
