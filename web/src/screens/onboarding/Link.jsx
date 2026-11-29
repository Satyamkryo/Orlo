import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Copy } from "lucide-react";
import { createLinkCode, getProfile, getState } from "../../api.js";
import { on, EVENTS } from "../../lib/events.js";
import OnbScreen, { useSlide, focusRing } from "../../components/onb/OnbScreen.jsx";

function group(code) {
  return code ? `${code.slice(0, 3)} ${code.slice(3)}` : "··· ···";
}

export default function Link() {
  const navigate = useNavigate();
  const anim = useSlide();
  const [code, setCode] = useState(null);
  const [linked, setLinked] = useState(false);
  const [error, setError] = useState(null);
  const [name, setName] = useState("them");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getProfile()
      .then((p) => p.parentCallName && setName(p.parentCallName))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const s = await getState();
        if (cancelled) return;
        if (s.linked) {
          setLinked(true);
          return;
        }
        if (s.link && s.link.code) {
          setCode(s.link.code);
        } else {
          const created = await createLinkCode();
          if (!cancelled) setCode(created.code);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    refresh();
    const timer = setInterval(refresh, 4000);
    const offLinked = on(EVENTS.LINKED, refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      offLinked();
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the code is on screen anyway.
    }
  }

  if (linked) {
    return (
      <OnbScreen anim={anim} cta={{ label: "Go to dashboard", onClick: () => navigate("/family") }} center>
        <div className="mt-10 flex flex-col items-center gap-6">
          <span className="anim-pop inline-flex h-24 w-24 items-center justify-center rounded-full bg-success text-white">
            <Check size={56} strokeWidth={3} aria-hidden />
          </span>
          <p role="status" className="m-0 text-[28px] font-semibold leading-tight">
            Linked with {name}&apos;s phone
          </p>
        </div>
      </OnbScreen>
    );
  }

  return (
    <OnbScreen
      anim={anim}
      onBack={() => navigate("/family/setup", { state: { dir: "back" } })}
      title={`Now set up ${name}'s phone`}
    >
      <div className="flex items-center justify-between gap-2 rounded-card border border-border bg-surface px-4 py-5 shadow-sm">
        <p
          className="m-0 font-body text-[44px] font-semibold leading-none tracking-[0.2em]"
          aria-live="polite"
          aria-label={code ? `Code ${code.split("").join(" ")}` : "Making a code"}
        >
          {group(code)}
        </p>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy code"}
          disabled={!code}
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-primary-soft disabled:opacity-40 ${focusRing}`}
        >
          {copied ? <Check size={22} aria-hidden /> : <Copy size={22} aria-hidden />}
        </button>
      </div>
      <p className="m-0 text-sm text-ink-muted">Valid for 24 hours</p>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {[`Open Orlo on ${name}'s phone.`, "Type this code on the number pad."].map((text, i) => (
          <li key={text} className="flex items-center gap-3 text-base">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
            {text}
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="m-0 text-sm font-semibold">{error}</p>}
      <p className="m-0 flex items-center gap-2 text-base text-ink-muted" role="status">
        Waiting for {name}&apos;s phone
        <span aria-hidden className="inline-flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="anim-dot inline-block h-1.5 w-1.5 rounded-full bg-ink" style={{ animationDelay: `${i * 200}ms` }} />
          ))}
        </span>
      </p>
    </OnbScreen>
  );
}
