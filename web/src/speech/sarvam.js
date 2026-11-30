// Sarvam speech provider: MediaRecorder → /api/stt, /api/tts → playback
// (spec 2.9 B). The key never leaves the server; on any Sarvam error the
// caller falls back to the browser provider. Never throws into the flow:
// listenAnswer resolves a status, speak resolves when playback ends.

import { monitorVad, worthSending } from "./vad.js";
import { requestMic as browserMic, chime } from "./browser.js";

export { chime };

function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", ""];
  for (const mime of candidates) {
    try {
      if (!mime || MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // try next
    }
  }
  return "";
}

export function isRecognitionSupported() {
  return typeof MediaRecorder !== "undefined";
}

export function isSynthesisSupported() {
  return typeof Audio !== "undefined";
}

export const requestMic = browserMic;

async function postStt(blob, lang) {
  const form = new FormData();
  form.append("audio", blob, "audio.webm");
  form.append("lang", lang);
  const res = await fetch("/api/stt", { method: "POST", body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || "Speech-to-text failed.");
    err.code = body?.error?.code || "PROVIDER_ERROR";
    throw err;
  }
  return body;
}

// The line playing now, so a new one (e.g. another language sample) can cut it off.
let stopCurrent = null;
export function stopSpeaking() {
  if (stopCurrent) stopCurrent();
}

export function speak(text, { lang = "en-IN", onStart } = {}) {
  stopSpeaking();
  return new Promise((resolve, reject) => {
    if (!text) {
      resolve();
      return;
    }
    const cap = setTimeout(() => cleanup(resolve), 20000);
    let audio = null;
    let cancelled = false;
    const mine = () => {
      cancelled = true;
      cleanup(resolve);
    };
    stopCurrent = mine;
    let finished = false;
    function cleanup(done) {
      if (finished) return;
      finished = true;
      clearTimeout(cap);
      if (stopCurrent === mine) stopCurrent = null;
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        try {
          audio.pause();
        } catch {
          // ignore
        }
      }
      done();
    }
    fetch("/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, lang }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const err = new Error(body?.error?.message || "Text-to-speech failed.");
          err.code = body?.error?.code || "PROVIDER_ERROR";
          throw err;
        }
        const blob = await res.blob();
        if (cancelled) return undefined;
        const url = URL.createObjectURL(blob);
        audio = new Audio(url);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          cleanup(resolve);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          cleanup(resolve);
        };
        return audio
          .play()
          .then(() => {
            const sec = audio && audio.duration;
            if (onStart) onStart({ durationMs: Number.isFinite(sec) && sec > 0 ? sec * 1000 : undefined });
          })
          .catch(() => cleanup(resolve));
      })
      .catch((err) => {
        cleanup(() => reject(err));
      });
  });
}

export function listenAnswer({ onInterim, lang = "en-IN", stopRef } = {}) {
  void onInterim;
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const seconds = () => Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
    const mimeType = pickMimeType();
    if (mimeType === null) {
      resolve({ status: "mic-error", seconds: seconds() });
      return;
    }

    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      resolve({ ...result, seconds: seconds() });
    };

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        let recorder;
        try {
          recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        } catch {
          for (const track of stream.getTracks()) track.stop();
          done({ status: "mic-error" });
          return;
        }
        const chunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        const finish = (outcome) => {
          recorder.onstop = async () => {
            for (const track of stream.getTracks()) track.stop();
            // Never post true silence: it carries no speech and would waste cap.
            // A soft answer the level check missed still goes to speech-to-text.
            const soft = outcome === "silence" && vad && worthSending(vad.levels());
            if ((outcome !== "silence" || soft) && chunks.length > 0) {
              try {
                const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
                const out = await postStt(blob, lang);
                if (out.transcript) {
                  done({
                    status: "heard",
                    transcript: out.transcript,
                    englishTranscript: out.englishTranscript || out.transcript,
                    audio: blob,
                    timing: vad ? vad.stats() : null,
                  });
                } else {
                  done({ status: "silence" });
                }
              } catch (err) {
                done({ status: "provider-error", code: err.code || "PROVIDER_ERROR" });
              }
            } else {
              done({ status: "silence" });
            }
          };
          try {
            recorder.stop();
          } catch {
            for (const track of stream.getTracks()) track.stop();
            done({ status: "noise" });
          }
        };

        // "Tap when done": the Talk screen can end the turn early.
        if (stopRef) {
          stopRef.current = () => {
            try {
              vad.stop();
            } catch {
              // already stopped
            }
            finish("heard");
          };
        }

        let vad;
        try {
          vad = monitorVad(stream, {
            onQuiet: () => finish("heard"),
            onNoSpeech: () => finish("silence"),
            onMax: (heard) => finish(heard ? "heard" : "silence"),
          });
        } catch {
          for (const track of stream.getTracks()) track.stop();
          done({ status: "mic-error" });
          return;
        }
        recorder.onerror = () => {
          try {
            vad.stop();
          } catch {
            // ignore
          }
          for (const track of stream.getTracks()) track.stop();
          done({ status: "noise" });
        };
        recorder.start(250);
      })
      .catch(() => done({ status: "mic-error" }));
  });
}
