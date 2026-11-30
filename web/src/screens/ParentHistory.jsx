import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getCheckins, getProfile } from "../api.js";
import { getLines } from "../i18n/lines.js";
import Notice from "../components/Notice.jsx";
import HistoryCard, { useDayPlayer } from "../components/HistoryCard.jsx";

// "Our talks": one big card per past check-in. All text comes from
// i18n/lines.js; the date from the browser's locale in the loved one's language.
function dayLabel(dateStr, lang) {
  const [y, m, d] = (dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return dateStr || "";
  try {
    return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(y, m - 1, d))
    );
  } catch {
    return dateStr;
  }
}

export default function ParentHistory() {
  const [lang, setLang] = useState("en-IN");
  const [checkins, setCheckins] = useState(null);
  const [error, setError] = useState(false);
  const player = useDayPlayer();
  const lines = getLines(lang);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProfile(), getCheckins(30)])
      .then(([profile, list]) => {
        if (cancelled) return;
        setLang(profile.language || "en-IN");
        setCheckins(list);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-full flex-col gap-4" lang={lang}>
      <header className="flex items-center gap-3">
        <Link
          to="/parent"
          aria-label={lines.history_back}
          className="inline-flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink shadow-sm active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <ArrowLeft size={28} aria-hidden />
        </Link>
        <h1 className="m-0 text-[28px] font-semibold leading-[36px]">{lines.history_title}</h1>
      </header>

      {error && <Notice tone="danger" size="large">{lines.ui_one_moment}</Notice>}
      {checkins && checkins.length === 0 && <p className="m-0 text-2xl text-ink-muted">{lines.history_empty}</p>}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {(checkins || []).map((c) => (
          <HistoryCard
            key={c.id}
            checkin={c}
            dayLabel={dayLabel(c.date, lang)}
            lines={lines}
            lang={lang}
            playing={player.playingId === c.id}
            currentTurn={player.playingId === c.id ? player.currentTurn : null}
            onPlay={player.play}
            onStop={player.stop}
          />
        ))}
      </ul>
    </main>
  );
}
