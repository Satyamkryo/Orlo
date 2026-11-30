// Browser speech provider: SpeechRecognition + speechSynthesis (spec 2.9 A).
// The Talk flow never blocks on providers: every failure resolves to a
// typed/button fallback instead of throwing into the check-in.

import { pickFemaleVoice, voicesForLang, isLatinText } from "./voices.js";

function recognitionClass() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isRecognitionSupported() {
  return Boolean(recognitionClass());
}

export function isSynthesisSupported() {
  return typeof window.speechSynthesis !== "undefined";
}

export async function requestMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("mic-unavailable");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) track.stop();
}

// Two-note chime (Web Audio, <= 300 ms) when listening starts.
export function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.12);
    });
    setTimeout(() => ctx.close(), 500);
  } catch {
    // Chime is a nicety; never break the flow.
  }
}

function loadedVoices() {
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

// One female voice per language, see voices.js (spec 1.14).
function pickVoice(lang) {
  const voices = loadedVoices();
  if (voices.length === 0) return { voice: null, level: 0 };
  return pickFemaleVoice(voices, lang);
}

// True when the device has voices loaded and none speaks this language. An
// English voice would read Indian-language text as nonsense, so speak() stays
// silent instead and the caption carries the line.
export function lacksVoiceFor(lang) {
  if (!isSynthesisSupported() || !lang || /^en([-_]|$)/i.test(lang)) return false;
  const voices = loadedVoices();
  return voices.length > 0 && voicesForLang(voices, lang).length === 0;
}

// Chrome names Punjabi (Gurmukhi) "pa-Guru-IN"; Odia is tried as "or-IN" and
// fails into the normal noise path where Chrome does not support it.
const RECOGNITION_LANG = { "pa-IN": "pa-Guru-IN", "od-IN": "or-IN" };

export function speak(text, { rate = 0.85, lang = "en-IN", onStart } = {}) {
  return new Promise((resolve) => {
    if (!isSynthesisSupported() || !text) {
      resolve();
      return;
    }
    // Safety cap: some WebViews never fire onend — never stall the flow.
    const cap = setTimeout(resolve, 15000);
    const done = () => {
      clearTimeout(cap);
      resolve();
    };
    // Level 3 is an English voice for a language the device cannot speak: fine
    // for English text, nonsense for Indic script, so then the caption carries it.
    const picked = pickVoice(lang);
    if (lacksVoiceFor(lang) && !(picked.level === 3 && isLatinText(text))) {
      // No voice on this device: leave the caption up long enough to read.
      console.warn("[speech] no browser voice for", lang, "- showing text only");
      const showFor = Math.min(7000, 1500 + text.length * 60);
      if (onStart) onStart({ durationMs: showFor });
      setTimeout(done, showFor);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = rate;
      utter.lang = lang;
      if (picked.voice) utter.voice = picked.voice;
      utter.onstart = () => {
        if (onStart) onStart({});
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  });
}

// Resolves heard | silence | noise | mic-error. Never rejects.
export function listenAnswer({ onInterim, lang = "en-IN", stopRef } = {}) {
  return new Promise((resolve) => {
    const Rec = recognitionClass();
    if (!Rec) {
      resolve({ status: "mic-error" });
      return;
    }
    const startedAt = Date.now();
    const seconds = () => Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;
    let rec;
    try {
      rec = new Rec();
    } catch {
      resolve({ status: "mic-error" });
      return;
    }
    let heard = "";
    let lastInterim = "";
    // Timing from recognition events (null when nothing was heard, never 0).
    const listenStart = Date.now();
    let firstSpeechAt = null;
    let lastSpeechAt = null;
    let speechEndAt = null;
    let pauseCount = 0;
    const markSpeech = () => {
      const now = Date.now();
      if (firstSpeechAt === null) firstSpeechAt = now;
      else if (now - lastSpeechAt > 1200) pauseCount += 1;
      lastSpeechAt = now;
    };
    const timing = () => {
      if (firstSpeechAt === null) return { speechSeconds: null, latencySeconds: null, pauses: null };
      const end = speechEndAt && speechEndAt >= firstSpeechAt ? Math.min(lastSpeechAt, speechEndAt) : lastSpeechAt;
      const span = (end - firstSpeechAt) / 1000;
      return {
        speechSeconds: span > 0 ? Math.round(span * 10) / 10 : null,
        latencySeconds: Math.round(((firstSpeechAt - listenStart) / 1000) * 10) / 10,
        pauses: pauseCount,
      };
    };
    let settled = false;
    let endTimer = null;
    let maxTimer = null;

    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(endTimer);
      clearTimeout(maxTimer);
      try {
        rec.stop();
      } catch {
        // ignore
      }
      resolve({ ...result, seconds: seconds(), timing: result.status === "heard" ? timing() : null });
    };

    const armEndTimer = () => {
      clearTimeout(endTimer);
      // 3 s of quiet after speech started ends the turn.
      endTimer = setTimeout(() => {
        done(heard ? { status: "heard", transcript: heard } : { status: "silence" });
      }, 3000);
    };

    rec.lang = RECOGNITION_LANG[lang] || lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    // 8 s with no speech at all: Orlo says it is listening.
    maxTimer = setTimeout(() => {
      if (!heard) done({ status: "silence" });
    }, 8000);
    // 60 s absolute cap.
    const capTimer = setTimeout(() => {
      done(heard ? { status: "heard", transcript: heard } : { status: "silence" });
    }, 60000);

    rec.onspeechend = () => {
      speechEndAt = Date.now();
    };
    // "Tap when done": the Talk screen can end the turn early.
    if (stopRef) {
      stopRef.current = () => {
        clearTimeout(capTimer);
        const partial = heard || lastInterim;
        done(partial ? { status: "heard", transcript: partial } : { status: "silence" });
      };
    }

    rec.onresult = (event) => {
      markSpeech();
      let interim = "";
      for (const result of event.results) {
        const text = result[0] ? result[0].transcript : "";
        if (result.isFinal) heard += (heard ? " " : "") + text;
        else interim += text;
      }
      if (interim) {
        lastInterim = interim;
        if (onInterim) onInterim(heard ? `${heard} ${interim}` : interim);
      }
      if (heard) armEndTimer();
    };
    rec.onerror = (event) => {
      const code = event && event.error;
      console.warn("[speech] recognition error:", code);
      if (code === "not-allowed" || code === "audio-capture" || code === "service-not-allowed") {
        clearTimeout(capTimer);
        done({ status: "mic-error" });
      } else if (code === "no-speech") {
        clearTimeout(capTimer);
        done({ status: "silence" });
      } else {
        // "network", "aborted", "language-not-supported", ...: noise path,
        // keeping any partial speech (final or interim).
        clearTimeout(capTimer);
        const partial = heard || lastInterim;
        done(partial ? { status: "heard", transcript: partial } : { status: "noise" });
      }
    };
    rec.onend = () => {
      clearTimeout(capTimer);
      // Short utterances sometimes arrive as interim only; prefer that
      // over reporting noise.
      const partial = heard || lastInterim;
      if (partial) {
        if (!heard) console.warn("[speech] ended with interim text only");
        done({ status: "heard", transcript: partial });
      } else {
        console.warn("[speech] recognition ended with no result");
        done({ status: "noise" });
      }
    };

    try {
      rec.start();
    } catch {
      clearTimeout(capTimer);
      done({ status: "noise" });
    }
  });
}
