import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, HelpCircle, X } from "lucide-react";
import { getCheckin, getCheckins, getProfile, getReminderDay } from "../api.js";
import { formatDay } from "../lib/format.js";
import { clockTime, moodOf } from "../lib/trends.js";
import Notice from "../components/Notice.jsx";
import TurnBubble from "../components/TurnBubble.jsx";
import SoundedCard from "../components/SoundedCard.jsx";
import Card, { SectionTitle } from "../components/family/Card.jsx";
import { REMINDER_STATUS } from "../components/family/ReminderTrend.jsx";
import { timeLabel } from "../lib/reminders.js";

const MED = {
  yes: { Icon: Check, cls: "text-success", word: "Taken" },
  no: { Icon: X, cls: "text-danger", word: "Missed" },
  unclear: { Icon: HelpCircle, cls: "text-warning", word: "Unclear" },
};

function Chip({ children, tone = "plain" }) {
  const cls = tone === "danger" ? "bg-danger-soft" : tone === "butter" ? "bg-butter" : "bg-primary-soft";
  return <span className={`rounded-pill px-3 py-1 text-sm font-semibold ${cls}`}>{children}</span>;
}

// What Orlo noted, honestly: "Unclear" when it could not tell.
function noted(record) {
  const pain = record.pain || [];
  const mood = moodOf({ record });
  return [
    ["Food", record.meal || "Unclear"],
    ["Going out", record.wentOut === true ? "Went out" : record.wentOut === false ? "Stayed in" : "Unclear"],
    ["Pain", pain.length ? pain.map((p) => p.bodyPart).join(", ") : "None mentioned"],
    ["Mood", mood ? mood.word : "Unclear"],
  ];
}

export default function FamilyDay() {
  const { id } = useParams();
  const [checkin, setCheckin] = useState(null);
  const [all, setAll] = useState([]);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [dayReminders, setDayReminders] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCheckin(id), getCheckins(30).catch(() => []), getProfile().catch(() => null)])
      .then(([c, list, p]) => {
        if (cancelled) return;
        setCheckin(c);
        getReminderDay(c.date).then((d) => !cancelled && setDayReminders(d.items || [])).catch(() => {});
        setAll(list);
        setProfile(p);
      })
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const name = (profile && profile.parentCallName) || "them";
  const record = (checkin && checkin.record) || {};
  const meds = record.medicines || [];

  return (
    <main className="flex min-h-full flex-col gap-3 font-body text-ink">
      <header className="flex items-center gap-3">
        <Link
          to="/family"
          aria-label="Back to the dashboard"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-card hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <ArrowLeft size={22} aria-hidden />
        </Link>
        {checkin && (
          <div>
            <h1 className="m-0 text-[26px] font-semibold leading-8">{formatDay(checkin.date)}</h1>
            <p className="m-0 text-sm text-ink-muted">
              {clockTime(checkin.completedAt)}
              {checkin.isDemo && " · Demo data"}
            </p>
          </div>
        )}
      </header>

      {error && (
        <Notice tone="danger">
          {error.code === "NOT_FOUND" ? "That day was not found." : `Could not load this day: ${error.message}`}
        </Notice>
      )}
      {!error && !checkin && <p className="m-0 text-base text-ink-muted">Loading…</p>}

      {checkin && (
        <>
          <Card i={0} className="p-4">
            <p className="m-0 text-lg leading-7">{checkin.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {meds.length > 0 && <Chip>Medicines {meds.filter((m) => m.taken === "yes").length} of {meds.length}</Chip>}
              {(record.pain || []).length > 0 && <Chip tone="butter">Pain mentioned</Chip>}
              {record.urgent && <Chip tone="danger">Urgent</Chip>}
              {record.medicalQuestion && <Chip>Asked a medical question</Chip>}
              {checkin.partial && <Chip tone="danger">Stopped early</Chip>}
            </div>
          </Card>

          <section aria-labelledby="talk-title" className="mt-2 flex flex-col gap-3">
            <SectionTitle id="talk-title">The talk</SectionTitle>
            <div className="flex flex-col gap-4">
              {(checkin.turns || []).map((t, i) => (
                <TurnBubble key={`${t.questionId}-${i}`} turn={t} lang={checkin.language} />
              ))}
            </div>
          </section>

          <SoundedCard checkin={checkin} all={all} name={name} />

          {(dayReminders.length > 0 || meds.length > 0) && (
            <Card i={4} className="p-4" aria-label="Reminders today">
              <h2 className="m-0 text-lg font-semibold">Reminders today</h2>
              <ul className="m-0 mt-1 list-none divide-y divide-border p-0">
                {dayReminders.length > 0
                  ? dayReminders.map((r) => {
                      const s = REMINDER_STATUS[r.status] || REMINDER_STATUS.pending;
                      return (
                        <li key={`${r.reminderId}@${r.time}`} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-base">
                            {r.label} <span className="text-sm text-ink-muted">{timeLabel(r.time)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            <s.Icon size={16} aria-hidden className={s.cls} /> {s.word}
                          </span>
                        </li>
                      );
                    })
                  : meds.map((m) => {
                      const s = MED[m.taken] || MED.unclear;
                      return (
                        <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-base">{m.name}</span>
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            <s.Icon size={16} aria-hidden className={s.cls} /> {s.word}
                          </span>
                        </li>
                      );
                    })}
              </ul>
            </Card>
          )}

          <Card i={5} className="p-4" aria-label="What Orlo noted">
            <h2 className="m-0 text-lg font-semibold">What Orlo noted</h2>
            <ul className="m-0 mt-1 list-none divide-y divide-border p-0">
              {noted(record).map(([label, value]) => (
                <li key={label} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="text-sm text-ink-muted">{label}</span>
                  <span className={`text-right text-base font-semibold ${value === "Unclear" ? "text-ink-muted" : ""}`}>{value}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </main>
  );
}
