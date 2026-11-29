import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { claimLinkCode, getConfig, getProfile, getState } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import { fill, getLines } from "../i18n/lines.js";
import { getBrowserProvider, getProvider } from "../speech/index.js";
import NumberPad from "../components/NumberPad.jsx";
import { buzz } from "../lib/haptics.js";

// The six circles of a UPI-style PIN: 28 px, navy when filled.
function Circles({ count, shake }) {
  return (
    <div className={`flex justify-center gap-4 ${shake ? "anim-shake" : ""}`} role="img" aria-label={`${count} / 6`}>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={`h-7 w-7 rounded-full border-2 border-primary transition-colors duration-100 ${i < count ? "bg-primary" : "bg-surface"}`}
        />
      ))}
    </div>
  );
}

// Speaks lines in order with the best voice available (Sarvam when the
// server has a key, the browser otherwise). Never throws.
async function speakAll(texts, lang) {
  let provider = getBrowserProvider();
  try {
    const cfg = await getConfig();
    if (cfg && cfg.sarvamEnabled) provider = getProvider({ sarvamEnabled: true });
  } catch {
    // Browser voice.
  }
  for (const text of texts) {
    try {
      await provider.speak(text, { lang });
    } catch {
      try {
        await getBrowserProvider().speak(text, { lang });
      } catch {
        // Text stays on screen.
      }
    }
  }
}

export default function ParentLink() {
  const navigate = useNavigate();
  const [state, setState] = useState(null);
  const [profile, setProfile] = useState(null);
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [shake, setShake] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [done, setDone] = useState(false);
  const spoke = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [s, p] = await Promise.all([getState(), getProfile().catch(() => null)]);
        if (cancelled) return;
        setState(s);
        setProfile(p);
      } catch {
        if (!cancelled) setState({ onboarded: false, link: null });
      }
    }
    load();
    const timer = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const lang = (profile && profile.language) || "en-IN";
  const lines = getLines(lang);
  const parent = (profile && profile.parentCallName) || "";
  const child = (profile && profile.childName) || "your family";
  const vars = { parent, child };
  const waiting = state ? !state.onboarded : false;
  const codeShowing = Boolean(state && state.onboarded && state.link && state.link.code);

  async function claim(full) {
    setClaiming(true);
    try {
      const res = await claimLinkCode(full);
      emit(EVENTS.LINKED);
      if (res && res.profile) setProfile(res.profile);
      setDone(true);
    } catch {
      setWrong(true);
      setShake(true);
      setTimeout(() => {
        setShake(false);
        setCode("");
      }, 300);
    } finally {
      setClaiming(false);
    }
  }

  function digit(d) {
    if (done || claiming) return;
    setWrong(false);
    const next = (code + d).slice(0, 6);
    setCode(next);
    if (next.length === 6) claim(next);
  }

  // Greeting and the consent line, spoken once when linked.
  useEffect(() => {
    if (!done || spoke.current) return;
    spoke.current = true;
    speakAll([fill(lines.greeting, vars), fill(lines.ui_consent, vars)], lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (done) {
    return (
      <main lang={lang} className="flex min-h-full flex-col items-center text-center anim-fade">
        <span className="anim-pop mt-8 inline-flex h-28 w-28 items-center justify-center rounded-full bg-success text-white">
          <Check size={72} strokeWidth={3} aria-hidden />
        </span>
        <p className="m-0 mt-8 text-[28px] font-semibold leading-[38px]">{fill(lines.greeting, vars)}</p>
        <p className="m-0 mt-4 text-2xl leading-9 text-ink-muted">{fill(lines.ui_consent, vars)}</p>
        <button
          type="button"
          onClick={() => {
            buzz();
            navigate("/parent");
          }}
          className="mt-auto inline-flex min-h-[80px] w-full items-center justify-center rounded-button bg-primary px-6 text-[26px] font-bold text-white transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          {lines.ui_ok}
        </button>
      </main>
    );
  }

  return (
    <main lang={lang} className="flex min-h-full flex-col gap-4">
      {waiting && (
        <p role="status" className="m-0 rounded-card bg-primary-soft px-4 py-3 text-center text-2xl leading-8">
          {lines.ui_link_waiting}
        </p>
      )}
      <div className="text-center">
        <h1 className="m-0 text-[28px] font-semibold leading-[36px]">{lines.ui_link_title}</h1>
        {profile && profile.childName && (
          <p className="m-0 mt-1 text-2xl leading-8 text-ink-muted">{fill(lines.ui_link_hint, vars)}</p>
        )}
      </div>
      <div className={`flex flex-col gap-4 rounded-card p-2 transition-shadow duration-500 ${codeShowing ? "ring-8 ring-accent/40" : ""}`}>
        <Circles count={code.length} shake={shake} />
        <p role="alert" className="m-0 min-h-[3.5rem] text-center text-2xl leading-8">
          {wrong ? fill(lines.ui_link_wrong, vars) : ""}
        </p>
        <NumberPad onDigit={digit} onBackspace={() => setCode((c) => c.slice(0, -1))} disabled={claiming} deleteLabel="⌫" />
      </div>
    </main>
  );
}
