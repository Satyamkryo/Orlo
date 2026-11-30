import { useEffect, useRef, useState } from "react";
import { Check, Volume2 } from "lucide-react";
import { getConfig } from "../../../api.js";
import { LANGUAGES } from "../../../lib/languages.js";
import { fill, getLines } from "../../../i18n/lines.js";
import { getProvider, getBrowserProvider } from "../../../speech/index.js";
import { lacksVoiceFor, isSynthesisSupported } from "../../../speech/browser.js";
import { focusRing } from "../../../components/onb/OnbScreen.jsx";
import { greetingLineId } from "../../../lib/timeOfDay.js";

// Plays a short greeting in Orlo's voice: Sarvam when the server has a key,
// the browser's voice otherwise. Never throws; returns "no-voice" when the
// device has no voice for the language and there is no Sarvam key.
// The greeting for this time of day (morning line if a language lacks the others).
const sampleGreeting = (lines) => lines[greetingLineId()] || lines.greeting;

export async function playSample(lang, callName) {
  const text = fill(sampleGreeting(getLines(lang)), { parent: callName || "" });
  let sarvamEnabled = false;
  try {
    const cfg = await getConfig();
    sarvamEnabled = Boolean(cfg && cfg.sarvamEnabled);
  } catch {
    // Config unreachable: browser voice.
  }
  if (sarvamEnabled) {
    try {
      await getProvider({ sarvamEnabled: true }).speak(text, { lang });
      return "played";
    } catch {
      // Fall through to the browser voice.
    }
  }
  if (!isSynthesisSupported() || lacksVoiceFor(lang)) return sarvamEnabled ? "failed" : "no-voice";
  try {
    window.speechSynthesis.cancel();
  } catch {
    // No speech synthesis.
  }
  await getBrowserProvider().speak(text, { lang });
  return "played";
}

// Asks the server for every sample once, in the background, so a tap plays at
// once (the server caches each line; cached lines don't count against the cap).
async function warmSamples(callName) {
  try {
    const cfg = await getConfig();
    if (!cfg || !cfg.sarvamEnabled) return;
  } catch {
    return;
  }
  for (const l of LANGUAGES) {
    const text = fill(sampleGreeting(getLines(l.code)), { parent: callName || "" });
    await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang: l.code }) }).catch(() => {});
  }
}

export function LanguageStep({ form, set }) {
  const [playing, setPlaying] = useState(null);
  const [noVoice, setNoVoice] = useState(null);
  const turn = useRef(0);

  useEffect(() => {
    warmSamples(form.parentCallName);
    // Once per call name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.parentCallName]);

  // A new tap cuts off the sample that is playing and plays the new one.
  async function sample(lang) {
    const mine = ++turn.current;
    setNoVoice(null);
    setPlaying(lang);
    try {
      const result = await playSample(lang, form.parentCallName);
      if (turn.current === mine && result === "no-voice") setNoVoice(lang);
    } finally {
      if (turn.current === mine) setPlaying(null);
    }
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Languages">
      {LANGUAGES.map((l) => {
        const selected = form.language === l.code;
        return (
          <li key={l.code}>
            <div className={`flex items-center rounded-card border-2 bg-surface ${selected ? "border-primary" : "border-border"}`}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => set("language", l.code)}
                className={`flex min-h-[64px] min-w-0 flex-1 items-center gap-3 rounded-card px-4 py-2 text-left ${focusRing}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl font-semibold leading-tight" lang={l.code}>{l.native}</span>
                  <span className="block text-sm text-ink-muted">{l.english}</span>
                </span>
                {selected && <Check size={22} aria-label="Selected" className="shrink-0 text-ink" />}
              </button>
              <button
                type="button"
                onClick={() => sample(l.code)}
                aria-label={`Hear Orlo say hello in ${l.english}`}
                className={`mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-primary-soft ${playing === l.code ? "bg-primary-soft" : ""} ${focusRing}`}
              >
                <Volume2 size={20} aria-hidden />
              </button>
            </div>
            {noVoice === l.code && (
              <p role="status" className="mb-0 mt-1.5 px-1 text-sm text-ink-muted">
                This phone has no voice for this language. Orlo will show the words on screen.
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
