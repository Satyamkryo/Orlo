import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Settings } from "lucide-react";
import { getSummary, getProfile, getCheckins, getConfig } from "../api.js";
import { on, EVENTS } from "../lib/events.js";
import { LEARNING_CHECKINS } from "../lib/trends.js";
import Notice from "../components/Notice.jsx";
import AlertCard from "../components/AlertCard.jsx";
import TodayCard from "../components/TodayCard.jsx";
import DayRow from "../components/DayRow.jsx";
import { visibleAlerts, splitAlerts } from "../lib/alerts.js";
import Trends from "../components/family/Charts.jsx";
import ReminderTrend from "../components/family/ReminderTrend.jsx";
import WeekCard from "../components/family/WeekCard.jsx";
import { SectionTitle } from "../components/family/Card.jsx";
import Card from "../components/family/Card.jsx";

// The questions they asked Orlo and the things they asked for (spec 2.24).

// The questions they asked Orlo and the things they asked for (spec 2.24).
// Prompt 1 stores these on the record; every shape is read defensively.
function askedAndWanted(record) {
  const list = (v) =>
    (Array.isArray(v) ? v : v == null ? [] : [v])
      .map((x) => (typeof x === "string" ? x.trim() : x && typeof x === "object" ? String(x.text || x.question || x.label || "").trim() : ""))
      .filter(Boolean)
      .slice(0, 3);
  return { asked: list(record && record.askedQuestions), wanted: list(record && record.requests) };
}
// "Updated 8:04 AM" (India time) from the moment the data was loaded.
function updatedAt(date) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })
    .format(date)
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

// At most 4 non-urgent alerts show at once, urgent ones always (spec 1.15). The rest
// wait behind "Show more", so the demo's fifth alert is one tap away, never lost.
// (Helper lives in lib/alerts.js so server tests cover it; missed_checkin is
// filtered there because the top card already says it.)

// "Questions and requests" for today (spec 2.24): what they asked Orlo and
// what they asked for. Hidden when today has neither.
function QuestionsCard({ checkin, name }) {
  const { asked, wanted } = askedAndWanted(checkin && checkin.record);
  if (!checkin || (asked.length === 0 && wanted.length === 0)) return null;
  return (
    <Card i={2} className="p-4" aria-label="Questions and requests">
      <h2 className="m-0 text-lg font-semibold">Questions and requests</h2>
      {asked.length > 0 && (
        <ul className="m-0 mt-2 list-none p-0">
          {asked.map((q, n) => (
            <li key={n} className="mt-1 text-base leading-6">
              <span className="text-ink-muted">Asked: </span>“{q}”
            </li>
          ))}
        </ul>
      )}
      {wanted.length > 0 && (
        <ul className="m-0 mt-2 list-none p-0">
          {wanted.map((q, n) => (
            <li key={n} className="mt-1 text-base leading-6">
              <span className="text-ink-muted">Asked for: </span>{q}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 mt-2 text-[13px] leading-[18px] text-ink-muted">From today&apos;s talk with {name}.</p>
    </Card>
  );
}

export default function FamilyDashboard({ embedded }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showMore, setShowMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const [summary, profile, checkins, config] = await Promise.all([
        getSummary(),
        getProfile(),
        getCheckins(30),
        getConfig().catch(() => null),
      ]);
      setData({ summary, profile, checkins, config, at: new Date() });
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    load();
    // Live sync: events for the same page, polling for separate devices.
    const timer = setInterval(() => {
      if (!cancelled) load();
    }, 4000);
    const offs = [
      on(EVENTS.CHECKIN_SAVED, load),
      on(EVENTS.PROFILE_UPDATED, load),
      on(EVENTS.LINKED, load),
      on(EVENTS.RESET, load),
    ];
    return () => {
      cancelled = true;
      clearInterval(timer);
      offs.forEach((off) => off());
    };
  }, [load]);

  if (error) {
    return (
      <main className="font-body">
        <Notice tone="danger">Could not load the dashboard: {error}</Notice>
      </main>
    );
  }
  if (!data) return <p className="font-body text-base text-ink-muted">Loading…</p>;

  const { summary, profile, checkins, config, at } = data;
  const name = profile.parentCallName || "Maa";
  const allDemo = checkins.length > 0 && checkins.every((c) => c.isDemo);
  const idByDate = new Map(checkins.map((c) => [c.date, c.id]));
  // The top TodayCard already covers "no check-in yet", so the list skips it.
  const { shown: alerts, more: moreAlerts } = splitAlerts(visibleAlerts(summary.alerts || []));
  // The server says when it is still learning; the count is the same rule.
  const learning = summary.learning ? true : checkins.length < LEARNING_CHECKINS;

  return (
    <main className="flex min-h-full flex-col gap-3 font-body text-ink">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-[26px] font-semibold leading-8">How {name} is doing</h1>
          <p className="m-0 mt-0.5 text-sm text-ink-muted">
            Updated {updatedAt(at)}
            {allDemo && <span className="ml-2 rounded-pill bg-butter px-2.5 py-0.5 text-xs font-semibold text-ink">Demo data</span>}
          </p>
        </div>
        <Link
          to="/family/settings"
          aria-label="Settings"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-card hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <Settings size={22} aria-hidden />
        </Link>
      </header>

      {learning && checkins.length > 0 && (
        <p role="note" className="m-0 rounded-button bg-butter px-3 py-2 text-sm">
          Still learning what&apos;s normal for {name}. Alerts for slow changes start after {LEARNING_CHECKINS} check-ins.
        </p>
      )}

      {config && !config.sarvamEnabled && config.sarvamReason === "limit_reached" && (
        <Notice>Daily Sarvam limit reached. Using browser speech until tomorrow.</Notice>
      )}

      <TodayCard checkin={summary.today.checkin} profile={profile} embedded={embedded} now={at} />

      <QuestionsCard checkin={summary.today.checkin} name={name} />

      <WeekCard name={name} />

      <section aria-labelledby="things-title" className="mt-3 flex flex-col gap-3">
        <SectionTitle id="things-title">Things to check on</SectionTitle>
        {alerts.length === 0 ? (
          <p className="m-0 text-base text-ink-muted">Nothing unusual this week.</p>
        ) : (
          alerts.map((a, n) => <AlertCard key={a.id} alert={a} parentName={name} parentPhone={profile.parentPhone} i={n + 2} />)
        )}
        {moreAlerts.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={showMore}
              onClick={() => setShowMore((v) => !v)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-button border border-border bg-surface px-4 font-semibold text-ink hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {showMore ? "Show fewer" : `Show ${moreAlerts.length} more`}
            </button>
            {showMore && moreAlerts.map((a, n) => <AlertCard key={a.id} alert={a} parentName={name} parentPhone={profile.parentPhone} i={n + 2} />)}
          </>
        )}
      </section>

      <section aria-labelledby="trend-title" className="mt-3 flex flex-col gap-3">
        <SectionTitle id="trend-title">Last 30 days</SectionTitle>
        <Trends series={summary.series} checkins={checkins} idByDate={idByDate} />
        <ReminderTrend items={summary.reminders} />
      </section>

      <section aria-labelledby="recent-title" className="mt-3 flex flex-col gap-2">
        <SectionTitle id="recent-title">Recent check-ins</SectionTitle>
        {checkins.length === 0 && <p className="m-0 text-base text-ink-muted">No check-ins yet.</p>}
        {checkins.slice(0, 7).map((c) => (
          <DayRow key={c.id} checkin={c} />
        ))}
      </section>

      {!embedded && (
        <div className="mt-2 flex flex-col gap-2">
          <Link to="/parent" className="inline-flex h-12 items-center justify-center rounded-button bg-primary px-5 font-semibold text-white">
            Simulate check-in
          </Link>
          <a href="/" className="py-2 text-center font-semibold underline">Back home</a>
        </div>
      )}
    </main>
  );
}
