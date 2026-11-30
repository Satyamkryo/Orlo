import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { familySignup, familyVerify } from "../../api.js";
import OnbScreen, { useSlide } from "../../components/onb/OnbScreen.jsx";

const LEN = 6;

// "+91 98••••••10": only the first and last two digits are shown.
export function maskPhone(phone) {
  const d = String(phone || "").replace(/^\+91/, "").replace(/\D/g, "");
  if (d.length < 5) return "+91 •••••";
  return `+91 ${d.slice(0, 2)}${"•".repeat(Math.max(d.length - 4, 1))}${d.slice(-2)}`;
}

export default function Verify({ phone }) {
  const navigate = useNavigate();
  const anim = useSlide();
  const [code, setCode] = useState(Array(LEN).fill(""));
  const [error, setError] = useState(null);
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const [wait, setWait] = useState(30);
  const refs = useRef([]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!phone) return <Navigate to="/family/signup" replace />;

  async function submit(digits) {
    setChecking(true);
    setError(null);
    try {
      await familyVerify(phone, digits.join(""));
      navigate("/family/setup");
    } catch {
      setError("That code didn't work. Try 123456 for the demo.");
      setShake(true);
      setTimeout(() => {
        setShake(false);
        setCode(Array(LEN).fill(""));
        if (refs.current[0]) refs.current[0].focus();
      }, 300);
    } finally {
      setChecking(false);
    }
  }

  function fill(from, text) {
    const clean = text.replace(/\D/g, "").slice(0, LEN - from);
    if (!clean) return;
    const next = [...code];
    clean.split("").forEach((c, i) => {
      next[from + i] = c;
    });
    setCode(next);
    const last = Math.min(from + clean.length, LEN - 1);
    if (refs.current[last]) refs.current[last].focus();
    if (next.every(Boolean)) submit(next);
  }

  function onKeyDown(i, e) {
    if (e.key === "Backspace" && !code[i] && i > 0) {
      e.preventDefault();
      const next = [...code];
      next[i - 1] = "";
      setCode(next);
      refs.current[i - 1].focus();
    }
    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1].focus();
    if (e.key === "ArrowRight" && i < LEN - 1) refs.current[i + 1].focus();
  }

  return (
    <OnbScreen
      anim={anim}
      onBack={() => navigate("/family/signup", { state: { dir: "back" } })}
      title={`Enter the code sent to ${maskPhone(phone)}`}
    >
      <div className={`flex gap-2 ${shake ? "anim-shake" : ""}`} role="group" aria-label="6-digit code">
        {code.map((c, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={c}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) setCode((cur) => cur.map((x, j) => (j === i ? "" : x)));
              else fill(i, v.slice(-1));
            }}
            onPaste={(e) => {
              e.preventDefault();
              fill(0, e.clipboardData.getData("text"));
            }}
            onKeyDown={(e) => onKeyDown(i, e)}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            aria-label={`Digit ${i + 1}`}
            disabled={checking}
            autoFocus={i === 0}
            className="h-14 w-[52px] min-w-0 flex-1 rounded-button border border-border bg-surface text-center text-2xl font-semibold text-ink focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary-soft"
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm font-semibold text-ink">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => fill(0, "123456")}
          disabled={checking}
          className="rounded-pill bg-butter px-3 py-1.5 text-sm font-semibold text-ink transition-transform duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Demo code: 123456
        </button>
        {wait > 0 ? (
          <span className="text-sm text-ink-muted">Resend in {wait}s</span>
        ) : (
          <button
            type="button"
            onClick={() => {
              familySignup(phone).catch(() => {});
              setWait(30);
            }}
            className="rounded-button px-2 py-2 text-sm font-semibold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Resend code
          </button>
        )}
      </div>
    </OnbScreen>
  );
}
