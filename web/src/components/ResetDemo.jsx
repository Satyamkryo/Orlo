import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { demoLoad, demoReset } from "../api.js";
import { emit, EVENTS } from "../lib/events.js";
import Notice from "./Notice.jsx";
import { SettingsGroup } from "./family/SettingsList.jsx";

const btn =
  "inline-flex min-h-[48px] items-center justify-center rounded-button px-4 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60";

// Demo group: load the 30 days of demo data, or wipe everything and start
// again from the welcome screen (asks first). The showcase listens for
// EVENTS.RESET and restarts both phones.
export default function ResetDemo() {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      await demoLoad();
      emit(EVENTS.PROFILE_UPDATED);
      emit(EVENTS.CHECKIN_SAVED);
      emit(EVENTS.LINKED);
    } catch (err) {
      setError(err.message || "Could not load the demo data.");
    } finally {
      setBusy(false);
    }
  }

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

  return (
    <SettingsGroup title="Demo" note="Deleting everything also removes answer audio, and starts again from the welcome screen.">
      <li className="flex flex-col gap-3 px-4 py-3">
        {error && <Notice tone="danger">{error}</Notice>}
        <button type="button" onClick={load} disabled={busy} className={`${btn} border border-primary bg-surface text-ink`}>
          Load demo data
        </button>
        {asking ? (
          <div className="rounded-button bg-danger-soft p-3">
            <p className="m-0 text-base font-semibold">Delete everything and start over?</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={reset} disabled={busy} className={`${btn} bg-danger text-lg font-bold text-white`}>
                {busy ? "Resetting…" : "Yes, reset"}
              </button>
              <button type="button" onClick={() => setAsking(false)} disabled={busy} className={`${btn} border border-border bg-surface text-ink`}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className={`${btn} border border-border bg-surface text-ink`}>
            Reset everything
          </button>
        )}
      </li>
    </SettingsGroup>
  );
}
