import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createLinkCode, getState } from "../../api.js";
import { on, EVENTS } from "../../lib/events.js";
import Notice from "../../components/Notice.jsx";

export default function Link() {
  const navigate = useNavigate();
  const [code, setCode] = useState(null);
  const [linked, setLinked] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let timer = null;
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
          if (!cancelled) {
            setCode(created.code);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    refresh();
    timer = setInterval(refresh, 4000);
    const offLinked = on(EVENTS.LINKED, refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      offLinked();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6 text-center">
        <h1 className="text-2xl font-bold text-ink">Link the parent&apos;s phone</h1>
        {error && <div className="mt-4 text-left"><Notice tone="danger">{error}</Notice></div>}
        {linked ? (
          <>
            <p className="mt-4 text-xl font-semibold text-success">Linked!</p>
            <button
              type="button"
              onClick={() => navigate("/family")}
              className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Open the dashboard
            </button>
          </>
        ) : (
          <>
            <p className="mt-3 text-base text-ink-muted">Enter this code on the parent&apos;s phone:</p>
            <p className="mt-2 text-5xl font-bold tracking-[0.3em] text-ink" aria-live="polite">
              {code || "······"}
            </p>
            <p className="mt-4 text-base text-ink-muted">Waiting for the parent&apos;s phone…</p>
          </>
        )}
      </div>
    </main>
  );
}
