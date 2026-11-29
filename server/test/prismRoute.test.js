import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-prism-"));
process.env.DATA_DIR = tmp;

const { createApp } = await import("../src/index.js");
const { loadOrSeed } = await import("../src/lib/store.js");
const { buildSeedDb } = await import("../src/lib/seed.js");
const { setSarvamFetch } = await import("../src/lib/sarvam.js");
const { config } = await import("../src/config.js");
const { readUsage, recordCall } = await import("../src/lib/usage.js");

let server;
let base;
let profile;
let calls = [];

beforeAll(async () => {
  config.sarvamApiKey = "";
  await loadOrSeed(() => buildSeedDb(new Date()));
  server = await new Promise((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
  profile = await (await fetch(base + "/api/profile")).json();
});

afterEach(() => {
  config.sarvamApiKey = "";
  config.dailyCallLimit = 0;
  calls = [];
});

afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  fs.rmSync(tmp, { recursive: true, force: true });
});

function payload() {
  const [m1, m2] = profile.medicines;
  const mk = (questionId, transcript, extra = {}) => ({ questionId, transcript, englishTranscript: transcript, inputMethod: "typed", ...extra });
  const now = new Date().toISOString();
  return {
    startedAt: now,
    completedAt: now,
    language: "hi-IN",
    turns: [
      mk("ask_med", "haan, subah chai ke baad le li thi", { medicineId: m1.id, medicineName: m1.name, taken: "yes" }),
      mk("ask_med", "haan", { medicineId: m2.id, medicineName: m2.name, taken: "yes" }),
      mk("ask_meal", "kal raat sirf khichdi khayi"),
      mk("ask_outing", "kahin nahi"),
      mk("ask_anything", "ghutne mein dard hai, main theek hoon"),
    ],
  };
}

const prismAnswers = () => ({
  mood: { type: "score", score: 1.1, confidence: 0.8, legend: {}, probabilities: {} },
  energy: { type: "score", score: 1.0 },
  emotion_lonely: { type: "noul", noul: 0.86 },
  safetyConcern: { type: "noul", noul: 0.02 },
  playingDown: { type: "noul", noul: 0.9 },
  wentOut: { type: "choice", choice: "stayed_in", confidence: 0.9, probabilities: { stayed_in: 0.93, went_out: 0.04, not_mentioned: 0.03 } },
  painSite: { type: "choice", choice: "knee", confidence: 0.9, probabilities: { knee: 0.91, none: 0.02, back: 0.02, other: 0.05 } },
});

const okFetch = (answers) => async (url, init) => {
  calls.push({ url, init });
  return { ok: true, status: 200, json: async () => ({ model: "sarvam-prism", answers, usage: { input_tokens: 100, output_tokens: 0 } }) };
};

async function post() {
  const res = await fetch(base + "/api/checkins", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload()),
  });
  return { status: res.status, checkin: (await res.json()).checkin };
}

async function waitFor(id, pred) {
  for (let i = 0; i < 100; i++) {
    const { checkin } = await (await fetch(`${base}/api/checkins/${id}`)).json();
    if (pred(checkin)) return checkin;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("timed out waiting for check-in");
}

describe("signals on save", () => {
  it("saves features and rules signals with no key, makes no Sarvam call", async () => {
    setSarvamFetch(okFetch(prismAnswers()));
    const { status, checkin } = await post();
    expect(status).toBe(201);
    expect(checkin.signalsBy).toBe("rules");
    expect(checkin.features.wordsPerAnswer).toBeGreaterThan(0);
    expect(checkin.signals.mood).toBeTypeOf("number");
    await new Promise((r) => setTimeout(r, 120));
    expect(calls).toHaveLength(0);
    expect((await waitFor(checkin.id, () => true)).signalsBy).toBe("rules");
  });
});

describe("POST /api/checkins with Sarvam Prism", () => {
  it("saves as rules first, then becomes prism; confirmed medicine and urgent flags are kept", async () => {
    config.sarvamApiKey = "test-key";
    let release;
    const gate = new Promise((r) => (release = r));
    setSarvamFetch(async (url, init) => {
      await gate;
      return okFetch(prismAnswers())(url, init);
    });
    const before = (await readUsage()).calls;
    const { status, checkin } = await post();
    expect(status).toBe(201);
    expect(checkin.signalsBy).toBe("rules");
    release();
    const done = await waitFor(checkin.id, (c) => c.signalsBy === "prism");
    expect(done.signals.mood).toBe(1.1);
    expect(done.signals.emotions.lonely).toBe(0.86);
    expect(done.signals.playingDown).toBe(0.9);
    expect(done.record.wentOut).toBe(false);
    expect(done.record.pain[0].bodyPart).toBe("knee");
    expect(done.record.medicines.map((m) => m.taken)).toEqual(["yes", "yes"]);
    expect(done.summary).toContain("Did not go out");
    expect(done.summary).toContain("knee pain");
    expect((await readUsage()).calls).toBe(before + 1);
  });

  it("calls the Decisions API with only the documented fields", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(okFetch(prismAnswers()));
    const { checkin } = await post();
    await waitFor(checkin.id, (c) => c.signalsBy === "prism");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.sarvam.ai/v2/systemone");
    expect(calls[0].init.headers["api-subscription-key"]).toBe("test-key");
    const body = JSON.parse(calls[0].init.body);
    expect(Object.keys(body).sort()).toEqual(["model", "questions", "state"]);
    expect(body.model).toBe("sarvam-prism");
    expect(body.state.language).toBe("hi-IN");
    expect(body.state.answers.length).toBeGreaterThan(0);
    for (const q of Object.values(body.questions)) {
      expect(Object.keys(q).every((k) => ["type", "instructions", "criteria"].includes(k))).toBe(true);
    }
  });

  it.each([
    ["an HTTP error", async () => ({ ok: false, status: 500, json: async () => ({}) })],
    ["a timeout", async () => { const e = new Error("aborted"); e.name = "AbortError"; throw e; }],
    ["an empty answer set", okFetch({})],
    ["no answers key", async () => ({ ok: true, status: 200, json: async () => ({ model: "sarvam-prism" }) })],
  ])("keeps the rules signals after %s", async (_name, impl) => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(impl);
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    const after = await waitFor(checkin.id, () => true);
    expect(after.signalsBy).toBe("rules");
    expect(after.signals.mood).toBeTypeOf("number");
    expect(after.record.medicines).toHaveLength(2);
  });

  it("makes no call once the daily cap is reached", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(okFetch(prismAnswers()));
    await recordCall();
    config.dailyCallLimit = (await readUsage()).calls;
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    expect(calls).toHaveLength(0);
    expect((await waitFor(checkin.id, () => true)).signalsBy).toBe("rules");
  });
});
