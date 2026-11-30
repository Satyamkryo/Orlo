import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import { canCall, recordCall } from "./usage.js";

// The only file that talks to Sarvam. All key use stays on the server.
// Every real call (STT, TTS, translate) counts against the daily cap;
// TTS/translation cache hits don't count and never touch the network.

export class SarvamError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// Orlo speaks as a warm female neighbour, matching the feminine Hindi lines
// in i18n/lines.js. "ishita" is Sarvam's top-rated Bulbul v3 female speaker
// and works in all 11 supported languages (see docs/ORLO_SPEC.md 2.9).
const TTS_SPEAKER = "ishita";

let fetchImpl = (...args) => globalThis.fetch(...args);

// Test hook: swap the HTTP layer without touching the network.
export function setSarvamFetch(fn) {
  fetchImpl = fn;
}

function cacheDir(...parts) {
  const base = process.env.DATA_DIR || path.join(process.cwd(), "data");
  return path.join(base, "cache", ...parts);
}

async function readJsonFile(file) {
  try {
    return JSON.parse(await fs.promises.readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function writeAtomicJson(file, value) {
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(value), "utf8");
  await fs.promises.rename(tmp, file);
}

function requireAllowed() {
  if (!config.sarvamApiKey) {
    throw new SarvamError("KEY_NOT_SET", "Sarvam key not set.");
  }
  return canCall(config.dailyCallLimit).then((allowed) => {
    if (!allowed) {
      throw new SarvamError("LIMIT_REACHED", "Daily Sarvam limit reached.");
    }
  });
}

async function postJson(urlPath, body) {
  const res = await fetchImpl(`https://api.sarvam.ai${urlPath}`, {
    method: "POST",
    headers: {
      "api-subscription-key": config.sarvamApiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Sarvam ${urlPath} failed with status ${res.status}`);
  }
  return res.json();
}

// STT: transcribe (native) + translate (English) in parallel. Always counts 2 calls.
export async function transcribeTurn(audioBuffer, mimeType, lang) {
  await requireAllowed();
  const runMode = async (mode) => {
    const form = new FormData();
    form.append("model", "saaras:v4");
    form.append("language_code", lang);
    form.append("mode", mode);
    form.append("file", new Blob([audioBuffer], { type: mimeType }), "audio.webm");
    const res = await fetchImpl("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": config.sarvamApiKey },
      body: form,
    });
    if (!res.ok) throw new Error(`Sarvam STT failed with status ${res.status}`);
    return res.json();
  };
  let native;
  let english;
  try {
    [native, english] = await Promise.all([runMode("transcribe"), runMode("translate")]);
  } catch (err) {
    console.warn("[sarvam] stt failed:", err.message);
    throw new SarvamError("PROVIDER_ERROR", "Sarvam speech-to-text failed.");
  }
  await recordCall();
  await recordCall();
  return {
    transcript: native.transcript || "",
    englishTranscript: english.transcript || native.transcript || "",
    language: native.language_code || lang,
  };
}

// TTS with a file cache: hits never touch the network and never count.
export async function speakText(text, lang) {
  const hash = createHash("sha1").update(`${lang}\n${TTS_SPEAKER}\n${text}`).digest("hex");
  const file = path.join(cacheDir("tts"), `${hash}.wav`);
  try {
    const cached = await fs.promises.readFile(file);
    return { audio: cached, cached: true };
  } catch {
    // cache miss — fall through to the real call
  }
  await requireAllowed();
  let base64;
  try {
    const data = await postJson("/text-to-speech", {
      text,
      language_code: lang,
      speaker: TTS_SPEAKER,
      model: "bulbul:v3",
      pace: 0.85,
    });
    base64 = data.audios && data.audios[0];
    if (!base64) throw new Error("empty TTS response");
  } catch (err) {
    console.warn("[sarvam] tts failed:", err.message);
    throw new SarvamError("PROVIDER_ERROR", "Sarvam text-to-speech failed.");
  }
  const audio = Buffer.from(base64, "base64");
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(file, audio);
  await recordCall();
  return { audio, cached: false };
}

// Translation with a per-language cache file: { sourceText: translated }.
export async function translateText(text, targetLang, sourceLang = "en-IN") {
  const file = path.join(cacheDir("script"), `${targetLang}.json`);
  const cached = (await readJsonFile(file)) || {};
  if (typeof cached[text] === "string") return cached[text];
  await requireAllowed();
  let translated;
  try {
    const data = await postJson("/translate", {
      input: text,
      source_language_code: sourceLang,
      target_language_code: targetLang,
      model: "sarvam-translate:v1",
    });
    translated = data.translated_text;
    if (!translated) throw new Error("empty translate response");
  } catch (err) {
    console.warn("[sarvam] translate failed:", err.message);
    throw new SarvamError("PROVIDER_ERROR", "Sarvam translate failed.");
  }
  cached[text] = translated;
  await writeAtomicJson(file, cached);
  await recordCall();
  return translated;
}

export const PRISM_TIMEOUT_MS = 8000;

// Chat completions (POST /v1/chat/completions, spec 2.25).
//
// Verified against docs.sarvam.ai 30 Nov 2026: V1 serves `sarvam-105b`
// (flagship, 128K context, reasoning on by default at `low`) and
// `sarvam-105b-conversations` (conversational variant post-trained for
// real-time dialogue/voice workloads, reasoning off). Default to the
// conversations variant for short turns: faster, and short `max_tokens`
// budgets are never eaten by reasoning tokens. The weekly note (spec 1.18)
// explicitly uses `sarvam-105b` with `reasoning_effort: "low"`.
// Counts as 1 call against the daily cap. Never logs message text.
export const CHAT_DEFAULT_MODEL = "sarvam-105b-conversations";
export const WEEKLY_MODEL = "sarvam-105b";

function stripCodeFences(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
}

export async function chat(
  messages,
  {
    model = CHAT_DEFAULT_MODEL,
    temperature = 0.3,
    maxTokens = 300,
    timeoutMs = 8000,
    json = false,
    reasoningEffort = null,
  } = {}
) {
  await requireAllowed();
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new SarvamError("PROVIDER_ERROR", "Sarvam chat failed.");
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let text;
  try {
    const res = await fetchImpl("https://api.sarvam.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "api-subscription-key": config.sarvamApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(reasoningEffort === null
          ? { reasoning_effort: null }
          : reasoningEffort
            ? { reasoning_effort: reasoningEffort }
            : {}),
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("empty response");
    text = json ? stripCodeFences(content) : content.trim();
    if (json && !text) throw new Error("empty response");
  } catch (err) {
    const why = err instanceof SarvamError ? err.message : err?.name === "AbortError" ? "timeout" : err.message;
    console.warn("[sarvam] chat failed:", why);
    if (err instanceof SarvamError) throw err;
    throw new SarvamError("PROVIDER_ERROR", "Sarvam chat failed.");
  } finally {
    clearTimeout(timer);
  }
  await recordCall();
  return { text };
}

// Sarvam Prism (Decisions API, POST /v2/systemone, spec 2.19). One request
// answers every question about one input; each answer is a probability, never
// free text. Only type / instructions / criteria are allowed per question.
// Counts as 1 call against the daily cap. Never logs what the loved one said.
export async function decide(state, questions, { timeoutMs = PRISM_TIMEOUT_MS } = {}) {
  await requireAllowed();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let answers;
  try {
    const res = await fetchImpl("https://api.sarvam.ai/v2/systemone", {
      method: "POST",
      headers: {
        "api-subscription-key": config.sarvamApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "sarvam-prism", state, questions }),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    answers = data && data.answers;
    if (!answers || typeof answers !== "object") throw new Error("empty response");
  } catch (err) {
    const why = err?.name === "AbortError" ? "timeout" : err.message;
    console.warn("[sarvam] prism failed:", why);
    throw new SarvamError("PROVIDER_ERROR", "Sarvam Prism failed.");
  } finally {
    clearTimeout(timer);
  }
  await recordCall();
  return answers;
}

// Sarvam chat (POST /v1/chat/completions). Used by the agent conversation
// (spec 2.23): the plan call and the per-turn call. Counts as 1 call against
// the daily cap. Never logs what the loved one said.
//
//   chat(messages, { model, temperature, maxTokens, timeoutMs, json }) -> { text }
// messages: [{ role: "system"|"user"|"assistant", content }].
// With json: true the model must reply with a JSON object (response_format).
export async function chat(
  messages,
  { model = "sarvam-105b", temperature = 0.7, maxTokens = null, timeoutMs = 8000, json = false } = {}
) {
  await requireAllowed();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let text;
  try {
    const body = { model, messages, temperature };
    if (Number.isFinite(maxTokens) && maxTokens > 0) body.max_tokens = maxTokens;
    if (json) body.response_format = { type: "json_object" };
    const res = await fetchImpl("https://api.sarvam.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "api-subscription-key": config.sarvamApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof text !== "string" || !text.trim()) throw new Error("empty response");
  } catch (err) {
    const why = err?.name === "AbortError" ? "timeout" : err.message;
    console.warn("[sarvam] chat failed:", why);
    throw new SarvamError("PROVIDER_ERROR", "Sarvam chat failed.");
  } finally {
    clearTimeout(timer);
  }
  await recordCall();
  return { text };
}
