import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-llm-"));
process.env.DATA_DIR = tmp;

const { createApp } = await import("../src/index.js");
const { loadOrSeed } = await import("../src/lib/store.js");
const { buildSeedDb } = await import("../src/lib/seed.js");
const { setSarvamFetch } = await import("../src/lib/sarvam.js");
const { config } = await import("../src/config.js");
const { readUsage } = await import("../src/lib/usage.js");

let server;
let base;
let profile;
let calls = [];

beforeAll(async () => {
  await loadOrSeed(() => buildSeedDb(new Date()));
  server = await new Promise((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
  profile = await (await fetch(base + "/api/profile")).json();
});

afterEach(() => {
  config.sarvamApiKey = "";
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
      mk("ask_med", "haan, subah chai ke baad le li thi", { medicineId: m1.id, medicineName: m1.name }),
      mk("ask_med", "haan", { medicineId: m2.id, medicineName: m2.name, taken: "yes" }),
      mk("ask_meal", "kal raat sirf khichdi khayi"),
      mk("ask_outing", "kahin nahi"),
      mk("ask_anything", "ghutne mein dard hai"),
    ],
  };
}

function llmJson() {
  return {
    medicines: profile.medicines.map((m) => ({ id: m.id, taken: "no" })),
    meal: "khichdi",
    ateWell: false,
    wentOut: false,
    metPeople: false,
    pain: [{ bodyPart: "knee", words: "knee pain" }],
    mood: "ok",
    urgent: false,
    urgentWords: [],
    medicalQuestion: false,
  };
}

const okFetch = (content) => async (url, init) => {
  calls.push({ url, init });
  return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) };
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

describe("POST /api/checkins with the Sarvam LLM", () => {
  it("saves as rules first, then becomes llm; confirmed medicine wins", async () => {
    config.sarvamApiKey = "test-key";
    let release;
    const gate = new Promise((r) => (release = r));
    setSarvamFetch(async (url, init) => {
      await gate;
      return okFetch(JSON.stringify(llmJson()))(url, init);
    });
    const before = (await readUsage()).calls;
    const { status, checkin } = await post();
    expect(status).toBe(201);
    expect(checkin.extractedBy).toBe("rules");
    release();
    const done = await waitFor(checkin.id, (c) => c.extractedBy === "llm");
    expect(done.record.medicines[0].taken).toBe("no");
    expect(done.record.medicines[1].taken).toBe("yes");
    expect(done.record.pain[0].bodyPart).toBe("knee");
    expect(done.summary).toContain("Did not go out");
    expect((await readUsage()).calls).toBe(before + 1);
    expect(calls[0].url).toBe("https://api.sarvam.ai/v1/chat/completions");
    const body = JSON.parse(calls[0].init.body);
    expect(body).toMatchObject({ model: "sarvam-105b-conversations", temperature: 0 });
  });

  it("keeps rules when the call fails", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    const after = await waitFor(checkin.id, () => true);
    expect(after.extractedBy).toBe("rules");
  });

  it("keeps rules when the call times out (abort)", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    });
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    expect((await waitFor(checkin.id, () => true)).extractedBy).toBe("rules");
  });

  it("keeps rules on bad JSON", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(okFetch("not json at all"));
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    expect((await waitFor(checkin.id, () => true)).extractedBy).toBe("rules");
  });

  it("makes no call and stays rules without a key", async () => {
    setSarvamFetch(okFetch(JSON.stringify(llmJson())));
    const { checkin } = await post();
    await new Promise((r) => setTimeout(r, 150));
    expect(calls).toHaveLength(0);
    expect((await waitFor(checkin.id, () => true)).extractedBy).toBe("rules");
  });

  it("/api/config exposes only the llmExtract flag", async () => {
    const cfg = await (await fetch(base + "/api/config")).json();
    expect(cfg.llmExtract).toBe(false);
    expect(cfg).not.toHaveProperty("llmEnabled");
    config.sarvamApiKey = "test-key";
    expect((await (await fetch(base + "/api/config")).json()).llmExtract).toBe(true);
  });
});
