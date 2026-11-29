import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-plan-"));
process.env.DATA_DIR = tmp;

const { createApp } = await import("../src/index.js");
const { writeDbAtomic } = await import("../src/lib/store.js");
const { buildSeedDb, buildEmptyDb, defaultProfile } = await import("../src/lib/seed.js");
const { setSarvamFetch } = await import("../src/lib/sarvam.js");
const { config } = await import("../src/config.js");
const { isKnownPlanEntry } = await import("../src/lib/questionBank.js");

let server;
let base;
let calls = [];

beforeAll(async () => {
  config.sarvamApiKey = "";
  const seed = buildSeedDb(new Date());
  await writeDbAtomic({ ...buildEmptyDb(), profile: { ...seed.profile, situations: ["diabetes", "lives_alone"] }, checkins: seed.checkins, state: { onboarded: true, linked: true, demo: true } });
  server = await new Promise((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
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

const getPlan = async () => (await fetch(`${base}/api/plan`)).json();

describe("GET /api/plan", () => {
  it("works with no key: a bank plan from the rules, no Sarvam call", async () => {
    setSarvamFetch(async () => {
      calls.push(1);
      throw new Error("must not be called");
    });
    const { plan, source } = await getPlan();
    expect(source).toBe("rules");
    expect(calls).toHaveLength(0);
    expect(plan.length).toBeGreaterThanOrEqual(5);
    expect(plan.length).toBeLessThanOrEqual(7);
    expect(plan.every(isKnownPlanEntry)).toBe(true);
    expect(plan[0]).toBe("ask_med:m1");
    expect(plan.at(-1)).toBe("ask_anything");
    expect(plan).toContain("fu_pain_better"); // the seed ends with a day of knee pain
  });

  it("with a key, Prism chooses among the eligible follow-ups (one call)", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return {
        ok: true, status: 200,
        json: async () => ({ answers: { slot1: { type: "choice", choice: "wb_laugh", probabilities: {} }, slot2: { type: "choice", choice: "cd_sugar", probabilities: {} } } }),
      };
    });
    const { plan, source } = await getPlan();
    expect(source).toBe("prism");
    expect(plan).toContain("wb_laugh");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.sarvam.ai/v2/systemone");
    expect(calls[0].body.model).toBe("sarvam-prism");
    expect(Object.keys(calls[0].body.questions)).toEqual(["slot1", "slot2"]);
    expect(plan.every(isKnownPlanEntry)).toBe(true);
  });

  it("ignores a pick that was never offered: no model-written question reaches the loved one", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => ({
      ok: true, status: 200,
      json: async () => ({ answers: { slot1: { type: "choice", choice: "How is your depression?" }, slot2: { type: "choice", choice: "../etc/passwd" } } }),
    }));
    const { plan, source } = await getPlan();
    expect(source).toBe("rules");
    expect(plan.every(isKnownPlanEntry)).toBe(true);
    expect(JSON.stringify(plan)).not.toMatch(/depress|passwd/);
  });

  it("falls back to the scorer when Prism fails", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    const { plan, source } = await getPlan();
    expect(source).toBe("rules");
    expect(plan.length).toBeGreaterThanOrEqual(5);
  });

  it("never holds the check-in up: a hanging Prism call is cut off within the 1.5 s budget", async () => {
    config.sarvamApiKey = "test-key";
    setSarvamFetch((url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => {
        const e = new Error("aborted");
        e.name = "AbortError";
        reject(e);
      });
    }));
    const started = Date.now();
    const { plan, source } = await getPlan();
    expect(Date.now() - started).toBeLessThan(1500);
    expect(source).toBe("rules");
    expect(plan.length).toBeGreaterThanOrEqual(5);
  }, 5000);

  it("makes no Prism call once the daily cap is reached", async () => {
    config.sarvamApiKey = "test-key";
    const { recordCall, readUsage } = await import("../src/lib/usage.js");
    await recordCall();
    config.dailyCallLimit = (await readUsage()).calls;
    setSarvamFetch(async () => {
      calls.push(1);
      throw new Error("no");
    });
    const { source } = await getPlan();
    expect(source).toBe("rules");
    expect(calls).toHaveLength(0);
  });
});

describe("the plan is saved with the check-in and shapes the next day", () => {
  const send = (extra) =>
    fetch(`${base}/api/checkins`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startedAt: "2026-11-28T08:00:00+05:30", completedAt: "2026-11-28T08:02:00+05:30", language: "hi-IN", speechProvider: "browser",
        turns: [{ questionId: "ask_sleep", prompt: "How did you sleep?", transcript: "no sleep, knee pain", inputMethod: "typed" }],
        ...extra,
      }),
    });

  it("stores a valid plan and rejects an unknown id or a long list", async () => {
    const ok = await send({ plan: ["ask_med:m1", "ask_sleep", "ask_anything"] });
    expect(ok.status).toBe(201);
    expect((await ok.json()).checkin.plan).toEqual(["ask_med:m1", "ask_sleep", "ask_anything"]);
    expect((await send({ plan: ["ask_meal", "tell_me_a_secret"] })).status).toBe(400);
    expect((await send({ plan: Array(13).fill("ask_meal") })).status).toBe(400);
    expect((await send({ plan: "ask_meal" })).status).toBe(400);
  });

  it("a feeling answer with pain is picked up as pain by the extract step", async () => {
    const res = await (await send({ plan: ["ask_feeling"], turns: [{ questionId: "ask_feeling", prompt: "How are you feeling?", transcript: "my knee is hurting", inputMethod: "typed" }] })).json();
    expect(res.checkin.record.pain[0].bodyPart).toBe("knee");
  });
});
