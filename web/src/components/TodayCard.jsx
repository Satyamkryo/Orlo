import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Pill, Utensils, Footprints, Smile, AlertTriangle } from "lucide-react";
import Card from "./family/Card.jsx";
import { clockTime, moodOf, todayStatus, checkinTimePassed } from "../lib/trends.js";

const PILL = {
  done: { cls: "bg-success-soft", Icon: Check, icon: "text-success" },
  none: { cls: "bg-butter", Icon: null, icon: "" },
  partial: { cls: "bg-danger-soft", Icon: AlertTriangle, icon: "text-danger" },
};

function Tile({ Icon, label, value, sub }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-button bg-primary-soft p-3">
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink-muted">
        <Icon size={16} aria-hidden /> {label}
      </span>
      {/* Keyed by the value so a change cross-fades in. */}
      <span key={value} className="anim-fade truncate font-body text-[22px] font-semibold leading-7">{value}</span>
      <span className="truncate text-[13px] text-ink-muted">{sub || "\u00a0"}</span>
    </div>
  );
}

export default function TodayCard({ checkin, profile, embedded, now }) {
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
      <Card i={1} aria-label="Today" className="p-4">
        <span className="inline-flex rounded-pill bg-butter px-3 py-1 text-sm font-semibold">Not yet today</span>
        <p className="m-0 mt-3 text-lg leading-7">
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
      </Card>
    );
  }

  const record = checkin.record || {};
  const status = todayStatus(checkin);
  const pill = PILL[status];
  const meds = record.medicines || [];
  const taken = meds.filter((m) => m.taken === "yes").length;
  const mood = moodOf(checkin);
  const pillText =
    status === "partial" ? "Stopped early: urgent" : `Checked in · ${clockTime(checkin.completedAt)}`;

  return (
    <Card i={1} aria-label="Today" className={`p-4 transition-shadow duration-300 ${flash ? "ring-2 ring-accent" : ""}`}>
      <span className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-sm font-semibold ${pill.cls}`}>
        {pill.Icon && <pill.Icon size={16} aria-hidden className={pill.icon} />} {pillText}
      </span>
      <p key={checkin.summary} className="anim-fade m-0 mt-3 text-lg leading-7">{checkin.summary}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Tile
          Icon={Pill}
          label="Medicines"
          value={meds.length ? `${taken} of ${meds.length} done` : "None set"}
          sub={meds.some((m) => m.taken === "no") ? `Missed ${meds.filter((m) => m.taken === "no").map((m) => m.name).join(", ")}` : null}
        />
        <Tile
          Icon={Utensils}
          label="Food"
          value={record.meal ? record.meal : "Unclear"}
          sub={record.ateWell === false ? "Ate little" : record.ateWell ? "Ate well" : null}
        />
        <Tile
          Icon={Footprints}
          label="Going out"
          value={record.wentOut === true ? "Went out" : record.wentOut === false ? "Stayed in" : "Unclear"}
        />
        <Tile Icon={Smile} label="Mood" value={mood ? mood.word : "Unclear"} sub={mood ? null : "Not clear from today's talk"} />
      </div>
    </Card>
  );
}

function timeOf(hhmm) {
  const [h, m] = String(hhmm || "08:00").split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}
