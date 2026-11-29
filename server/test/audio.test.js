import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/index.js";
import { loadOrSeed } from "../src/lib/store.js";
import { buildSeedDb } from "../src/lib/seed.js";
import {
  audioFileName,
  audioPath,
  isSafeCheckinId,
  parseTurnIndex,
  looksLikeWebm,
  isWebmMime,
} from "../src/lib/audioFiles.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-audio-"));
process.env.DATA_DIR = tmp;

let server;
let base;
let checkinId;

const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("fake-clip-bytes")]);

function clipForm(buffer, type = "audio/webm;codecs=opus") {
  const form = new FormData();
  form.append("audio", new Blob([buffer], { type }), "audio.webm");
  return form;
}

function upload(id, turn, form) {
  return fetch(`${base}/api/checkins/${id}/audio/${turn}`, { method: "POST", body: form });
}

beforeAll(async () => {
  await loadOrSeed(() => buildSeedDb(new Date()));
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(`${base}/api/checkins`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      language: "en-IN",
      speechProvider: "sarvam",
      turns: [
        { questionId: "ask_sleep", prompt: "How did you sleep?", transcript: "Well" },
        { questionId: "ask_anything", prompt: "Anything else?", transcript: "No" },
      ],
    }),
  });
  checkinId = (await res.json()).checkin.id;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("audio file-name helpers", () => {
  it("builds <turn>.webm only from whole-number turns", () => {
    expect(audioFileName(0)).toBe("0.webm");
    expect(audioFileName("7")).toBe("7.webm");
    for (const bad of ["-1", "1.5", "../1", "1e1", "", "100", "abc", null, undefined, -1, 1.5]) {
      expect(audioFileName(bad)).toBeNull();
    }
  });

  it("accepts only plain check-in ids", () => {
    expect(isSafeCheckinId("c_20261128_ab12")).toBe(true);
    for (const bad of ["", "../x", "a/b", "a\\b", "a.b", "a b", "x".repeat(65), null, 5]) {
      expect(isSafeCheckinId(bad)).toBe(false);
    }
  });

  it("keeps resolved paths inside <data>/audio/<id>/", () => {
    const p = audioPath(tmp, "c_1", "2");
    expect(p).toBe(path.join(tmp, "audio", "c_1", "2.webm"));
    expect(audioPath(tmp, "..", "2")).toBeNull();
    expect(audioPath(tmp, "c_1", "../../db")).toBeNull();
  });

  it("checks mime type and WebM header", () => {
    expect(isWebmMime("audio/webm;codecs=opus")).toBe(true);
    expect(isWebmMime("audio/mpeg")).toBe(false);
    expect(looksLikeWebm(WEBM)).toBe(true);
    expect(looksLikeWebm(Buffer.from("hello world"))).toBe(false);
  });

  it("parseTurnIndex rejects odd values", () => {
    expect(parseTurnIndex("0")).toBe(0);
    expect(parseTurnIndex("49")).toBe(49);
    expect(parseTurnIndex("50")).toBeNull();
  });
});

describe("POST /api/checkins/:id/audio/:turn", () => {
  it("accepts a clip, stores it in the data dir, sets audioUrl and serves it", async () => {
    const res = await upload(checkinId, 1, clipForm(WEBM));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.audioUrl).toBe(`/audio/${checkinId}/1`);
    expect(fs.existsSync(path.join(tmp, "audio", checkinId, "1.webm"))).toBe(true);

    const detail = await (await fetch(`${base}/api/checkins/${checkinId}`)).json();
    expect(detail.checkin.turns[1].audioUrl).toBe(body.audioUrl);
    expect(detail.checkin.turns[0].audioUrl).toBeUndefined();

    const served = await fetch(base + body.audioUrl);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toContain("audio/webm");
    expect(Buffer.from(await served.arrayBuffer()).equals(WEBM)).toBe(true);
  });

  it("returns NOT_FOUND for an unknown check-in", async () => {
    const res = await upload("c_20000101_ffff", 0, clipForm(WEBM));
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("returns NOT_FOUND for a turn the check-in does not have", async () => {
    const res = await upload(checkinId, 9, clipForm(WEBM));
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("rejects a non-audio upload with BAD_REQUEST", async () => {
    const wrongType = await upload(checkinId, 0, clipForm(WEBM, "text/plain"));
    expect(wrongType.status).toBe(400);
    expect((await wrongType.json()).error.code).toBe("BAD_REQUEST");

    const wrongBytes = await upload(checkinId, 0, clipForm(Buffer.from("not audio at all")));
    expect(wrongBytes.status).toBe(400);
    expect((await wrongBytes.json()).error.code).toBe("BAD_REQUEST");

    const missing = await upload(checkinId, 0, new FormData());
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe("BAD_REQUEST");
  });

  it("rejects an oversized upload with BAD_REQUEST", async () => {
    const big = Buffer.concat([WEBM, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const res = await upload(checkinId, 0, clipForm(big));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("BAD_REQUEST");
    expect(fs.existsSync(path.join(tmp, "audio", checkinId, "0.webm"))).toBe(false);
  });

  it("rejects a bad turn value with BAD_REQUEST", async () => {
    const res = await upload(checkinId, "abc", clipForm(WEBM));
    expect(res.status).toBe(400);
  });

  it("GET /audio returns NOT_FOUND for missing or unsafe paths", async () => {
    const missing = await fetch(`${base}/audio/${checkinId}/0`);
    expect(missing.status).toBe(404);
    const unsafe = await fetch(`${base}/audio/..%2F..%2Fdb/0`);
    expect(unsafe.status).toBe(404);
  });

  it("config never exposes audio", async () => {
    const text = JSON.stringify(await (await fetch(`${base}/api/config`)).json());
    expect(text).not.toMatch(/audio|transcript/i);
  });
});
