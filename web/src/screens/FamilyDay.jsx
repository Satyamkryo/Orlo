import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCheckin } from "../api.js";
import Notice from "../components/Notice.jsx";
import TurnBubble from "../components/TurnBubble.jsx";
import { formatDay } from "../lib/format.js";

export default function FamilyDay() {
  const { id } = useParams();
  const [checkin, setCheckin] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getCheckin(id)
      .then((c) => {
        if (!cancelled) setCheckin(c);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-4 pb-10">
        <Link to="/family" className="font-semibold text-primary">
          ← All days
        </Link>

        {error && (
          <div className="mt-4">
            <Notice tone="danger">
              {error.code === "NOT_FOUND" ? "That day was not found." : `Could not load this day: ${error.message}`}
            </Notice>
          </div>
        )}

        {!error && !checkin && <p className="mt-4 text-base text-ink-muted">Loading…</p>}

        {checkin && (
          <>
            <h1 className="mt-2 text-2xl font-bold text-ink">{formatDay(checkin.date)}</h1>
            {checkin.isDemo && (
              <span className="mt-1 inline-block rounded-pill bg-surface-muted px-2.5 py-0.5 text-sm text-ink-muted">
                Demo data
              </span>
            )}
            <p className="mt-2 text-base leading-6 text-ink">{checkin.summary}</p>

            <div className="mt-5 flex flex-col gap-4">
              {(checkin.turns || []).map((t, i) => (
                <TurnBubble key={`${t.questionId}-${i}`} turn={t} />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
