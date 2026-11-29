import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Settings } from "lucide-react";
import { getSummary, getProfile, getCheckins, getConfig } from "../api.js";
import { on, EVENTS } from "../lib/events.js";
import Notice from "../components/Notice.jsx";
import AlertCard from "../components/AlertCard.jsx";
import TodayCard from "../components/TodayCard.jsx";
import DayStrip from "../components/DayStrip.jsx";
import DayRow from "../components/DayRow.jsx";

export default function FamilyDashboard({ embedded }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [summary, profile, checkins, config] = await Promise.all([
        getSummary(),
        getProfile(),
        getCheckins(30),
        getConfig().catch(() => ({ sarvamEnabled: true, sarvamReason: "ok" })),
      ]);
      setData({ summary, profile, checkins, config });
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    load().then(() => {});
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
      <main className="flex min-h-full justify-center bg-bg">
        <div className="w-full max-w-[430px] p-4">
          <Notice tone="danger">Could not load the dashboard: {error}</Notice>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-full justify-center bg-bg">
        <div className="w-full max-w-[430px] p-4">
          <p className="text-base text-ink-muted">Loading…</p>
        </div>
      </main>
    );
  }

  const { summary, profile, checkins, config } = data;
  const name = profile.parentCallName || "Maa";
  const allDemo = checkins.length > 0 && checkins.every((c) => c.isDemo);
  const idByDate = new Map(checkins.map((c) => [c.date, c.id]));

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-4 pb-10">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink">How {name} is doing</h1>
            {allDemo && (
              <span className="mt-1 inline-block rounded-pill bg-surface-muted px-2.5 py-0.5 text-sm text-ink-muted">
                Demo data
              </span>
            )}
          </div>
          <Link
            to="/family/settings"
            aria-label="Settings"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-button border border-border bg-surface text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <Settings size={22} aria-hidden />
          </Link>
        </header>

        {config && !config.sarvamEnabled && config.sarvamReason === "limit_reached" && (
          <div className="mt-4">
            <Notice>Daily Sarvam limit reached. Using browser speech until tomorrow.</Notice>
          </div>
        )}

        {config && !config.sarvamEnabled && config.sarvamReason !== "limit_reached" && (
          <div className="mt-4">
            <Notice>
              Sarvam key not set. Using your browser&apos;s speech. Add SARVAM_API_KEY for more
              Indian languages.
            </Notice>
          </div>
        )}

        <div className="mt-4">
          <TodayCard checkin={summary.today.checkin} embedded={embedded} />
        </div>

        <section aria-label="Things to check on" className="mt-6">
          <h2 className="text-lg font-semibold text-ink">Things to check on</h2>
          {summary.alerts.length === 0 ? (
            <p className="mt-2 text-base text-ink-muted">Nothing unusual this week.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {summary.alerts.map((a) => (
                <AlertCard key={a.id} alert={a} />
              ))}
            </div>
          )}
        </section>

        <section aria-label="Last 30 days" className="mt-6">
          <h2 className="text-lg font-semibold text-ink">Last 30 days</h2>
          <div className="mt-3">
            <DayStrip series={summary.series} idByDate={idByDate} />
          </div>
        </section>

        <section aria-label="Recent check-ins" className="mt-6">
          <h2 className="text-lg font-semibold text-ink">Recent check-ins</h2>
          <div className="mt-3 flex flex-col gap-2">
            {checkins.slice(0, 7).map((c) => (
              <DayRow key={c.id} checkin={c} />
            ))}
          </div>
        </section>

        {!embedded && (
          <div className="mt-6 flex flex-col gap-2">
            <Link
              to="/parent"
              className="inline-flex min-h-[48px] items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Simulate check-in
            </Link>
            <a href="/" className="py-2 text-center font-semibold text-primary">
              Back home
            </a>
          </div>
        )}
      </div>
    </main>
  );
}
