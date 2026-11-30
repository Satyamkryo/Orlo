import { useEffect, useState } from "react";
import { getWeekly } from "../../api.js";
import { on, EVENTS } from "../../lib/events.js";
import Card, { CardTitle } from "./Card.jsx";

// "This week" (spec 1.18 R8): the weekly note for the family, 3-4 plain
// sentences about the 7 days before it was written. Written once a week on the
// server and cached there; the card only shows it (no refresh button). It is
// fetched again only after a demo load or reset, which wipes the cache.
export default function WeekCard({ name }) {
  const [weekly, setWeekly] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getWeekly().then((w) => {
        if (!cancelled && w) setWeekly(w);
      });
    load();
    const off = on(EVENTS.RESET, load);
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  // No talks this week yet: the server sends no note, so there is no card.
  if (!weekly || !weekly.note) return null;
  return (
    <Card i={2} className="p-4" aria-label="This week">
      <CardTitle>This week</CardTitle>
      <p className="m-0 mt-2 text-base leading-6">{weekly.note}</p>
      <p className="m-0 mt-2 text-[13px] leading-[18px] text-ink-muted">
        Written for {name} · {weekly.by === "sarvam" ? "written by Sarvam" : "from the last 7 days"} · updates once a week
      </p>
    </Card>
  );
}
