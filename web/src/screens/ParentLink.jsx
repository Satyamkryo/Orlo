import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { claimLinkCode, getState } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import Notice from "../components/Notice.jsx";
import NumberPad from "../components/NumberPad.jsx";

function CodeBoxes({ code }) {
  const digits = (code || "").padEnd(6, " ").slice(0, 6).split("");
  return (
    <div className="flex justify-center gap-2" aria-label={`Code entered: ${code || "empty"}`}>
      {digits.map((d, i) => (
        <span
          key={i}
          aria-hidden
          className="inline-flex h-16 w-11 items-center justify-center rounded-button border border-border bg-surface text-3xl font-bold text-ink"
        >
          {d.trim() || ""}
        </span>
      ))}
    </div>
  );
}

export default function ParentLink() {
  const navigate = useNavigate();
  const [onboarded, setOnboarded] = useState(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [claiming, setClaiming] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getState()
      .then((s) => !cancelled && setOnboarded(Boolean(s.onboarded)))
      .catch(() => !cancelled && setOnboarded(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function claim(fullCode) {
    setClaiming(true);
    setError(null);
    try {
      const res = await claimLinkCode(fullCode);
      emit(EVENTS.LINKED);
      setDone(res.profile);
    } catch (err) {
      setError(err.message);
      setCode("");
    } finally {
      setClaiming(false);
    }
  }

  function digit(d) {
    if (done || claiming) return;
    setError(null);
    const next = (code + d).slice(0, 6);
    setCode(next);
    if (next.length === 6) claim(next);
  }

  if (done) {
    const child = (done && done.childName) || "your family";
    return (
      <main className="flex min-h-full justify-center bg-bg">
        <div className="w-full max-w-[430px] p-6 text-center">
          <p className="mt-8 text-3xl font-bold text-success">Linked!</p>
          <p className="mt-4 text-2xl leading-9 text-ink">
            I will talk with you every day and tell {child} how you are doing.
          </p>
          <button
            type="button"
            onClick={() => navigate("/parent")}
            className="mt-8 inline-flex min-h-[88px] w-full items-center justify-center rounded-button bg-primary px-6 text-2xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Start
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6 pb-10">
        {onboarded === false && (
          <div className="mb-4">
            <Notice>Waiting for your family to set up Orlo. You can enter the code as soon as they show it.</Notice>
          </div>
        )}
        <h1 className="text-center text-2xl font-bold text-ink">Enter the code from your family</h1>
        <div className="mt-4">
          <CodeBoxes code={code} />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-center text-xl font-semibold text-danger">
            {error}
          </p>
        )}
        <div className="mt-4">
          <NumberPad onDigit={digit} onBackspace={() => setCode((c) => c.slice(0, -1))} disabled={claiming} />
        </div>
      </div>
    </main>
  );
}
