import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { demoReset } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import Notice from "./Notice.jsx";

// Settings: wipe everything and go back to the empty first-start state.
// Asks first; the showcase listens for EVENTS.RESET and restarts both phones.
export default function ResetDemo() {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function reset() {
    setBusy(true);
    setError(null);
    try {
      await demoReset();
      emit(EVENTS.RESET);
      navigate("/family/welcome", { replace: true });
    } catch (err) {
      setError(err.message || "Could not reset.");
      setBusy(false);
    }
  }

  const buttonBase =
    "inline-flex min-h-[44px] items-center justify-center rounded-button px-4 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60";

  return (
    <section className="mt-8 border-t border-border pt-6">
      <h2 className="text-lg font-semibold text-ink">Reset demo</h2>
      <p className="mt-1 text-base text-ink-muted">
        Deletes all check-ins, answer audio and settings, and starts again from the welcome screen.
      </p>
      {error && (
        <div className="mt-3">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
      {asking ? (
        <div className="mt-3 rounded-card border border-border bg-danger-soft p-4">
          <p className="text-base font-semibold text-ink">Delete everything and start over?</p>
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              onClick={reset}
              disabled={busy}
              className={`${buttonBase} bg-danger text-white`}
            >
              {busy ? "Resetting." : "Yes, reset"}
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              disabled={busy}
              className={`${buttonBase} border border-border bg-surface text-ink`}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className={`${buttonBase} mt-3 border border-danger bg-surface text-danger`}
        >
          Reset demo data
        </button>
      )}
    </section>
  );
}
