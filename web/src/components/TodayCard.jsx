import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Pill, Utensils, Footprints, Smile, AlertTriangle, Clock } from "lucide-react";
import Card from "./family/Card.jsx";
import { clockTime, moodOf, todayStatus, checkinTimePassed } from "../lib/trends.js";

// Today is the one dark card on the dashboard. A tile shows what Orlo found out;
// a small badge says whether it is good ("ok"), worth a look ("watch"), or
// nothing is shown when Orlo could not tell (the value is dimmed instead).
function Tile({ Icon, label, value, sub, tone }) {
  const unclear = tone === "unclear";
  return (
    <div className="relative flex min-w-0 flex-col gap-1 rounded-2xl bg-cream/10 p-3.5">
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-cream/70">
        <Icon size={15} aria-hidden /> {label}
      </span>
      {/* Keyed by the value so a change cross-fades in. */}
      <span key={value} className={`anim-fade truncate font-body text-[20px] font-semibold leading-7 ${unclear ? "text-cream/55" : "text-cream"}`}>{value}</span>
      <span className="truncate text-[13px] text-cream/70">{sub || "\u00a0"}</span>
      {tone === "ok" && (
        <span aria-hidden className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-success-soft text-success">
          <Check size={13} strokeWidth={3} />
        </span>
      )}
      {tone === "watch" && (
        <span aria-hidden className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-ink">
          <span className="text-[12px] font-bold leading-none">!</span>
        </span>
      )}
    </div>
  );
}

// `today` comes from /api/summary (server/src/lib/today.js): the latest talk,
// every talk today in order, and the day's merged record. Each talk's summary
// was written once when it was saved, so the card only changes on a new talk.
export default function TodayCard({ today, profile, embedded, now }) {
  const checkin = (today && today.checkin) || null;
  const name = (profile && profile.parentCallName) || "them";
  const [flash, setFlash] = useState(false);
  const seen = useRef(checkin ? `${checkin.id}:${checkin.completedAt}` : null);

  // A new or updated check-in: a 1 s mustard outline.
  useEffect(() => {
    const now = checkin ? `${checkin.id}:${checkin.completedAt}` : null;
    if (now && seen.current !== now && seen.current !== undefined) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1000);
      seen.current = now;
      return () => clearTimeout(t);
    }
    seen.current = now;
    return undefined;
  }, [checkin]);

  if (!checkin) {
    const time = profile ? timeOf(profile.checkinTime) : "the usual time";
    const passed = checkinTimePassed(profile && profile.checkinTime, now || new Date());
    return (
      <Card i={1} aria-label="Today" className="flex items-start gap-3.5 p-4">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-butter text-ink">
          <Clock size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 font-display text-[19px] font-medium leading-6">{passed ? "Not talked yet today" : "Check-in later today"}</h2>
          <p className="m-0 mt-1 text-base leading-6 text-ink/80">
            {passed ? `${name} hasn't talked yet today. Orlo asked at ${time}.` : `Orlo will talk to ${name} at ${time}.`}
          </p>
          {!embedded && (
            <Link
              to="/parent"
              className="mt-3 inline-flex h-12 items-center justify-center rounded-button bg-primary px-5 font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Simulate check-in
            </Link>
          )}
        </div>
      </Card>
    );
  }

  const record = (today && today.record) || checkin.record || {};
  const talks = (today && today.talks && today.talks.length ? today.talks : [{ id: checkin.id, at: checkin.completedAt, summary: checkin.summary }]);
  const status = todayStatus(checkin);
  const partial = status === "partial";
  const meds = record.medicines || [];
  const taken = meds.filter((m) => m.taken === "yes").length;
  const missed = meds.filter((m) => m.taken === "no");
  const mood = moodOf({ signals: (today && today.signals) || checkin.signals, record });
  const pillText = partial
    ? "Stopped early: urgent"
    : talks.length > 1
      ? `Talked ${talks.length} times today · last ${clockTime(checkin.completedAt)}`
      : `Checked in · ${clockTime(checkin.completedAt)}`;

  const medsTone = meds.length === 0 ? "unclear" : missed.length > 0 ? "watch" : taken === meds.length ? "ok" : "unclear";
  const foodTone = record.ateWell === false ? "watch" : record.ateWell ? "ok" : "unclear";
  const outTone = record.wentOut === true ? "ok" : record.wentOut === false ? "watch" : "unclear";
  const moodTone = !mood ? "unclear" : mood.score <= 1 ? "watch" : mood.score >= 3 ? "ok" : "unclear";

  return (
    <section
      aria-label="Today"
      style={{ "--i": 1 }}
      className={`anim-fade-up rounded-card bg-primary p-5 text-cream shadow-card transition-shadow duration-300 ${flash ? "ring-4 ring-accent" : ""}`}
    >
      <span
        className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-sm font-semibold ${
          partial ? "bg-danger text-white" : "bg-cream/15 text-cream"
        }`}
      >
        {partial ? <AlertTriangle size={15} aria-hidden /> : <Check size={15} aria-hidden className="text-butter" />} {pillText}
      </span>
      {talks.length === 1 ? (
        <p key={talks[0].id} className="anim-fade m-0 mt-3.5 font-display text-[22px] font-normal leading-8">{talks[0].summary}</p>
      ) : (
        <ol className="m-0 mt-3.5 flex list-none flex-col gap-3 p-0">
          {talks.map((t) => (
            <li key={t.id} className="anim-fade flex gap-3">
              <span className="mt-1 shrink-0 whitespace-nowrap self-start rounded-pill bg-cream/15 px-2 py-0.5 text-[12px] font-semibold leading-4 text-cream/80">{clockTime(t.at)}</span>
              <p className="m-0 font-display text-[18px] font-normal leading-7">{t.summary}</p>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Tile
          Icon={Pill}
          label="Medicines"
          tone={medsTone}
          value={meds.length ? `${taken} of ${meds.length} done` : "None set"}
          sub={missed.length ? `Missed ${missed.map((m) => m.name).join(", ")}` : null}
        />
        <Tile
          Icon={Utensils}
          label="Food"
          tone={foodTone}
          value={record.meal ? record.meal : "Unclear"}
          sub={record.ateWell === false ? "Ate little" : record.ateWell ? "Ate well" : null}
        />
        <Tile
          Icon={Footprints}
          label="Going out"
          tone={outTone}
          value={record.wentOut === true ? "Went out" : record.wentOut === false ? "Stayed in" : "Unclear"}
        />
        <Tile Icon={Smile} label="Mood" tone={moodTone} value={mood ? mood.word : "Unclear"} sub={mood ? null : "Not clear from today's talk"} />
      </div>
    </section>
  );
}

function timeOf(hhmm) {
  const [h, m] = String(hhmm || "08:00").split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}
