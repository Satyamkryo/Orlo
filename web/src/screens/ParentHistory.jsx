import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, X, HelpCircle } from "lucide-react";
import { getCheckins, getProfile } from "../api.js";
import { getLines } from "../i18n/lines.js";
import Notice from "../components/Notice.jsx";

// Parent History: one big card per past check-in. Short labels only; all
// text comes from i18n/lines.js, the date from the browser's own locale.

function medStatus(checkin, lines) {
  const meds = (checkin.record && checkin.record.medicines) || [];
  if (meds.some((m) => m.taken === "no")) {
    return { Icon: X, cls: "text-danger", label: lines.history_missed };
  }
  if (meds.some((m) => m.taken === "unclear")) {
    return { Icon: HelpCircle, cls: "text-warning", label: lines.history_unclear };
  }
  if (meds.length > 0) return { Icon: Check, cls: "text-success", label: lines.history_taken };
  return null;
}

// "2026-11-27" -> weekday, day and month in the parent's language.
function dayLabel(dateStr, lang) {
  const [y, m, d] = (dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return dateStr || "";
  try {
    return new Intl.DateTimeFormat(lang, {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
  } catch {
    return dateStr;
  }
}

export default function ParentHistory() {
  const [lang, setLang] = useState("en-IN");
  const [checkins, setCheckins] = useState(null);
  const [error, setError] = useState(null);
  const lines = getLines(lang);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProfile(), getCheckins(30)])
      .then(([profile, list]) => {
        if (cancelled) return;
        setLang(profile.language || "en-IN");
        setCheckins(list);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6">
        <Link
          to="/parent"
          className="inline-flex min-h-[72px] items-center gap-3 rounded-button px-2 text-2xl font-bold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <ArrowLeft size={32} aria-hidden />
          {lines.history_back}
        </Link>
        <h1 lang={lang} className="mt-2 text-3xl font-bold text-ink">
          {lines.history_title}
        </h1>

        {error && (
          <div className="mt-4">
            <Notice tone="danger">{error}</Notice>
          </div>
        )}
        {checkins && checkins.length === 0 && (
          <p lang={lang} className="mt-6 text-2xl text-ink-muted">
            {lines.history_empty}
          </p>
        )}

        <ul className="mt-4 flex flex-col gap-3">
          {(checkins || []).map((c) => {
            const status = medStatus(c, lines);
            return (
              <li
                key={c.id}
                lang={lang}
                className="flex min-h-[72px] flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-card border border-border bg-surface px-5 py-3"
              >
                <span className="text-2xl font-semibold text-ink">{dayLabel(c.date, lang)}</span>
                {status && (
                  <span className={`flex items-center gap-2 text-2xl ${status.cls}`}>
                    <status.Icon size={28} aria-hidden />
                    {status.label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
