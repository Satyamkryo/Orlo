import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getWeekly } from "../../api.js";
import Card from "./Card.jsx";

// "This week" (spec 1.18 R8): the weekly note for the family, 3-4 plain
// sentences from that week's signals, alerts and reminder stats. Cached per
// ISO week on the server; Refresh rebuilds it on demand.
export default function WeekCard({ name }) {
  const [weekly, setWeekly] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getWeekly().then((w) => {
      if (!cancelled && w) setWeekly(w);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function refresh() {
    setBusy(true);
    try {
      const w = await getWeekly(true);
      if (w) setWeekly(w);
    } finally {
      setBusy(false);
    }
  }

  // No talks this week yet: the server sends no note, so there is no card.
  if (!weekly || !weekly.note) return null;
  return (
    <Card i={2} className="p-4" aria-label="This week">
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">This week</h2>
        <button
          type="button"
          onClick={refresh}
          disabled={busy}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-button border border-border bg-surface px-3 text-sm font-semibold text-ink hover:bg-primary-soft disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <RefreshCw size={16} aria-hidden />
          {busy ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <p className="m-0 mt-2 text-base leading-6">{weekly.note}</p>
      <p className="m-0 mt-2 text-[13px] leading-[18px] text-ink-muted">
        Written for {name} · {weekly.by === "sarvam" ? "written by Sarvam" : "from this week's numbers"}
      </p>
    </Card>
  );
}
