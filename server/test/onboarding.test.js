import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/index.js";
import { writeDbAtomic } from "../src/lib/store.js";
import { initDb } from "../src/lib/store.js";
import { buildEmptyDb, buildSeedDb, defaultProfile } from "../src/lib/seed.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-onboarding-"));
process.env.DATA_DIR = tmp;

let server;
let base;

beforeAll(async () => {
  await writeDbAtomic(buildEmptyDb());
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

async function call(method, p, body) {
  const res = await fetch(base + p, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

describe("onboarding + linking flow", () => {
  it("starts empty: reset gives a blank state", async () => {
    const reset = await call("POST", "/api/demo/reset");
    expect(reset.status).toBe(200);
    const state = await call("GET", "/api/state");
    expect(state.body).toEqual({ onboarded: false, linked: false, demo: false, link: null });
  });

  it("link/code requires onboarding", async () => {
    const r = await call("POST", "/api/link/code");
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("BAD_REQUEST");
  });

  it("signup stores the phone and returns the demo OTP", async () => {
    const r = await call("POST", "/api/family/signup", { phone: "+910000000000" });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, demoOtp: "123456" });

    const bad = await call("POST", "/api/family/signup", { phone: "" });
    expect(bad.status).toBe(400);
  });

  it("verify rejects wrong codes and accepts 123456", async () => {
    const wrong = await call("POST", "/api/family/verify", { phone: "+910000000000", otp: "000000" });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.message).toMatch(/123456/);

    const ok = await call("POST", "/api/family/verify", { phone: "+910000000000", otp: "123456" });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true });
  });

  it("first profile save marks onboarded", async () => {
    const profile = { ...defaultProfile(), childPhone: "+910000000000" };
    const r = await call("PUT", "/api/profile", profile);
    expect(r.status).toBe(200);
    const state = await call("GET", "/api/state");
    expect(state.body.onboarded).toBe(true);
    expect(state.body.linked).toBe(false);
  });

  it("link code round-trips: create, wrong claim, good claim", async () => {
    const created = await call("POST", "/api/link/code");
    expect(created.status).toBe(200);
    expect(created.body.code).toMatch(/^[1-9]\d{5}$/);

    const state = await call("GET", "/api/state");
    expect(state.body.link).toEqual({ code: created.body.code, expiresAt: created.body.expiresAt });

    const wrong = await call("POST", "/api/link/claim", { code: "000000" });
    expect(wrong.status).toBe(400);

    const ok = await call("POST", "/api/link/claim", { code: created.body.code });
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);
    expect(ok.body.profile.parentCallName).toBe("Maa");

    const after = await call("GET", "/api/state");
    expect(after.body.linked).toBe(true);
  });

  it("demo/load seeds and marks demo; reset wipes", async () => {
    const load = await call("POST", "/api/demo/load");
    expect(load.status).toBe(200);

    const state = await call("GET", "/api/state");
    expect(state.body).toMatchObject({ onboarded: true, linked: true, demo: true });

    const summary = await call("GET", "/api/summary");
    expect(summary.body.series).toHaveLength(30);
    const types = summary.body.alerts.map((a) => a.type);
    for (const t of ["pain_repeating", "not_going_out", "eating_less", "speaking_less", "loneliness"]) {
      expect(types).toContain(t);
    }

    await call("POST", "/api/demo/reset");
    const empty = await call("GET", "/api/state");
    expect(empty.body).toEqual({ onboarded: false, linked: false, demo: false, link: null });
    const list = await call("GET", "/api/checkins?limit=30");
    expect(list.body.checkins).toHaveLength(0);
  });
});

describe("legacy migration", () => {
  it("migrates a pre-onboarding database to linked demo state", async () => {
    await writeDbAtomic(buildSeedDb(new Date()));
    const { db, initialized } = await initDb(buildEmptyDb);
    expect(initialized).toBe(false);
    expect(db.state).toEqual({ onboarded: true, linked: true, demo: true });
    expect(db.family).toEqual({ phone: defaultProfile().childPhone, verified: true });
    expect(db.checkins).toHaveLength(30);
    await writeDbAtomic(buildEmptyDb());
  });
});
