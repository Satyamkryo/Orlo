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

  it("saves the family's own words for Someone else and Something else", async () => {
    const r = await put({ ...defaultProfile(), relationship: "other", relationshipOther: "  Mother-in-law ", situations: ["other"], situationOther: "Recovering from a fall" });
    expect(r.status).toBe(200);
    expect(r.body.relationshipOther).toBe("Mother-in-law");
    expect(r.body.situationOther).toBe("Recovering from a fall");
    const got = await (await fetch(`${base}/api/profile`)).json();
    expect(got.relationshipOther).toBe("Mother-in-law");
    expect(got.situationOther).toBe("Recovering from a fall");
  });

  it("drops the words when other is not picked, and rejects long text", async () => {
    const r = await put({ ...defaultProfile(), relationship: "mother", relationshipOther: "Aunt", situations: ["old_age"], situationOther: "x" });
    expect(r.body.relationshipOther).toBeNull();
    expect(r.body.situationOther).toBeNull();
    expect((await put({ ...defaultProfile(), relationship: "other", relationshipOther: "a".repeat(41) })).status).toBe(400);
    expect((await put({ ...defaultProfile(), situations: ["other"], situationOther: 5 })).status).toBe(400);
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

describe("the loved one's phone number", () => {
  it("is optional, compacted when given, and null when empty", async () => {
    let r = await put({ ...defaultProfile(), parentPhone: "+91 00000-00000" });
    expect(r.status).toBe(200);
    expect(r.body.parentPhone).toBe("+910000000000");
    r = await put({ ...defaultProfile(), parentPhone: "" });
    expect(r.body.parentPhone).toBeNull();
    const { parentPhone, ...without } = defaultProfile();
    r = await put(without);
    expect(r.status).toBe(200);
    expect(r.body.parentPhone).toBeNull();
  });

  it("rejects something that is not a number", async () => {
    expect((await put({ ...defaultProfile(), parentPhone: "call me" })).status).toBe(400);
    expect((await put({ ...defaultProfile(), parentPhone: "123" })).status).toBe(400);
    expect((await put({ ...defaultProfile(), parentPhone: 9876543210 })).status).toBe(400);
  });

  it("is null on old profiles", async () => {
    const { parentPhone, ...old } = defaultProfile();
    await writeDbAtomic({ ...buildEmptyDb(), profile: old });
    expect((await (await fetch(`${base}/api/profile`)).json()).parentPhone).toBeNull();
    expect(migrateProfile({ parentPhone: "  " }).parentPhone).toBeNull();
    expect(migrateProfile({}).parentPhone).toBeNull();
  });
});
