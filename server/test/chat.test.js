import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-chat-"));
process.env.DATA_DIR = tmp;
process.env.SARVAM_API_KEY = "test-key";
delete process.env.SARVAM_DAILY_CALL_LIMIT;

const { chat, setSarvamFetch, SarvamError, CHAT_DEFAULT_MODEL } = await import(
  "../src/lib/sarvam.js"
);
const { config } = await import("../src/config.js");
const { readUsage } = await import("../src/lib/usage.js");

let calls = [];

beforeEach(async () => {
  calls = [];
  config.sarvamApiKey = "test-key";
  config.dailyCallLimit = 0;
  await fs.promises.rm(path.join(tmp, "usage.json"), { force: true });
  setSarvamFetch(async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Hello there." } }],
      }),
    };
  });
});

describe("sarvam chat()", () => {
  it("posts to /v1/chat/completions with the fast default model and counts 1 call", async () => {
    expect(CHAT_DEFAULT_MODEL).toBe("sarvam-105b-conversations");
    const before = (await readUsage()).calls;
    const out = await chat([{ role: "user", content: "Say hi." }]);
    expect(out).toEqual({ text: "Hello there." });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.sarvam.ai/v1/chat/completions");
    expect(calls[0].options.headers["api-subscription-key"]).toBe("test-key");
    expect(calls[0].body.model).toBe("sarvam-105b-conversations");
    expect(calls[0].body.messages).toEqual([{ role: "user", content: "Say hi." }]);
    expect(calls[0].body.temperature).toBe(0.3);
    expect(calls[0].body.max_tokens).toBe(300);
    expect((await readUsage()).calls).toBe(before + 1);
  });

  it("sends response_format json_object and strips code fences when json=true", async () => {
    setSarvamFetch(async (url, options) => {
      calls.push({ url, options, body: JSON.parse(options.body) });
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '```json\n{"a": 1}\n```' } }],
        }),
      };
    });
    const out = await chat([{ role: "user", content: "Reply JSON." }], { json: true });
    expect(out).toEqual({ text: '{"a": 1}' });
    expect(calls[0].body.response_format).toEqual({ type: "json_object" });
  });

  it("maps aborts to PROVIDER_ERROR and logs only the reason", async () => {
    const warned = [];
    const orig = console.warn;
    console.warn = (...a) => warned.push(a);
    try {
      setSarvamFetch(async () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        throw err;
      });
      await expect(chat([{ role: "user", content: "secret words here" }])).rejects.toMatchObject({
        code: "PROVIDER_ERROR",
      });
      expect(calls).toHaveLength(0);
      expect(warned.length).toBe(1);
      expect(warned[0][0]).toBe("[sarvam] chat failed:");
      expect(JSON.stringify(warned)).not.toContain("secret words here");
      expect((await readUsage()).calls).toBe(0);
    } finally {
      console.warn = orig;
    }
  });

  it("throws LIMIT_REACHED at the cap without fetching", async () => {
    config.dailyCallLimit = 1;
    setSarvamFetch(async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => ({ choices: [{ message: { content: "x" } }] }) };
    });
    await chat([{ role: "user", content: "one" }]);
    expect(calls).toHaveLength(1);
    await expect(chat([{ role: "user", content: "two" }])).rejects.toMatchObject({
      code: "LIMIT_REACHED",
    });
    expect(calls).toHaveLength(1);
  });

  it("throws PROVIDER_ERROR on bad JSON without counting", async () => {
    for (const bad of [
      { choices: [] },
      { choices: [{ message: {} }] },
      { choices: [{ message: { content: "   " } }] },
      {},
    ]) {
      setSarvamFetch(async () => ({ ok: true, json: async () => bad }));
      await expect(chat([{ role: "user", content: "hi" }])).rejects.toMatchObject({
        code: "PROVIDER_ERROR",
      });
    }
    expect((await readUsage()).calls).toBe(0);
  });

  it("throws PROVIDER_ERROR on HTTP errors", async () => {
    setSarvamFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    await expect(chat([{ role: "user", content: "hi" }])).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
    });
    expect((await readUsage()).calls).toBe(0);
  });

  it("throws KEY_NOT_SET without a key", async () => {
    config.sarvamApiKey = "";
    await expect(chat([{ role: "user", content: "hi" }])).rejects.toMatchObject({
      code: "KEY_NOT_SET",
    });
    expect(SarvamError).toBeDefined();
  });
});
