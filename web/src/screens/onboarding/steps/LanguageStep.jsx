import { useRef, useState } from "react";
import { Check, Volume2 } from "lucide-react";
import { getConfig } from "../../../api.js";
import { LANGUAGES } from "../../../lib/languages.js";
import { fill, getLines } from "../../../i18n/lines.js";
import { getProvider, getBrowserProvider } from "../../../speech/index.js";
import { lacksVoiceFor, isSynthesisSupported } from "../../../speech/browser.js";
import { focusRing } from "../../../components/onb/OnbScreen.jsx";

// Plays a short greeting in Orlo's voice: Sarvam when the server has a key,
// the browser's voice otherwise. Never throws; returns "no-voice" when the
// device has no voice for the language and there is no Sarvam key.
export async function playSample(lang, callName) {
  const text = fill(getLines(lang).greeting, { parent: callName || "" });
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
  if (!isSynthesisSupported() || lacksVoiceFor(lang)) return "no-voice";
  await getBrowserProvider().speak(text, { lang });
  return "played";
}

export function LanguageStep({ form, set }) {
  const [playing, setPlaying] = useState(null);
  const [noVoice, setNoVoice] = useState(null);
  const busy = useRef(false);

  async function sample(lang) {
    if (busy.current) return;
    busy.current = true;
    setNoVoice(null);
    setPlaying(lang);
    try {
      const result = await playSample(lang, form.parentCallName);
      if (result === "no-voice") setNoVoice(lang);
    } finally {
      busy.current = false;
      setPlaying(null);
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
                Voice sample needs a Sarvam key
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
