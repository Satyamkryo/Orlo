import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/index.js";
import { writeDbAtomic } from "../src/lib/store.js";
import { buildEmptyDb, defaultProfile } from "../src/lib/seed.js";
import { migrateProfile } from "../src/lib/profileOptions.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-profile-"));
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

async function put(body) {
  const res = await fetch(`${base}/api/profile`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("relationship and situations", () => {
  it("saves both and returns them", async () => {
    const r = await put({ ...defaultProfile(), relationship: "grandfather", situations: ["diabetes", "lives_alone", "diabetes"] });
    expect(r.status).toBe(200);
    expect(r.body.relationship).toBe("grandfather");
    expect(r.body.situations).toEqual(["diabetes", "lives_alone"]);
    const got = await (await fetch(`${base}/api/profile`)).json();
    expect(got.situations).toEqual(["diabetes", "lives_alone"]);
  });

  it("defaults them when the client omits them", async () => {
    const { relationship, situations, ...rest } = defaultProfile();
    const r = await put(rest);
    expect(r.status).toBe(200);
    expect(r.body.relationship).toBeNull();
    expect(r.body.situations).toEqual([]);
  });

  it("rejects unknown values", async () => {
    expect((await put({ ...defaultProfile(), relationship: "boss" })).status).toBe(400);
    expect((await put({ ...defaultProfile(), situations: ["flu"] })).status).toBe(400);
    expect((await put({ ...defaultProfile(), situations: "old_age" })).status).toBe(400);
  });

  it("old profiles without the fields still load", async () => {
    const { relationship, situations, ...old } = defaultProfile();
    await writeDbAtomic({ ...buildEmptyDb(), profile: old });
    const got = await (await fetch(`${base}/api/profile`)).json();
    expect(got.relationship).toBeNull();
    expect(got.situations).toEqual([]);
    expect(migrateProfile(null)).toBeNull();
  });
});
