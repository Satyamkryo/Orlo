import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import Card from "./Card.jsx";
import { byDate, median, moodOf, weeklyPain, wordsPerAnswer, usualWords } from "../../lib/trends.js";

// The "Last 30 days" cards. Plain SVG, no chart library. Each card has a
// headline, the chart, and a visually hidden summary for screen readers.
// `series` is the server's 30 days (date, medsTaken, pain), oldest first.

function ChartCard({ i, id, title, headline, summary, children, legend }) {
  return (
    <Card i={i} id={id} className="scroll-mt-4 p-4" aria-label={title}>
      <h3 className="m-0 text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">{title}</h3>
      <p className="m-0 mt-1 font-display text-[19px] font-medium leading-6 tracking-[-0.01em]">{headline}</p>
      <div className="mt-4">{children}</div>
      {legend && <div className="mt-2 text-[13px] text-ink-muted">{legend}</div>}
      <p className="sr-only">{summary}</p>
    </Card>
  );
}

const SQUARE = { all: "bg-success", some: "bg-warning", unclear: "bg-warning", none: "bg-danger" };
const SQUARE_WORD = { all: "all taken", some: "some taken", unclear: "unclear", none: "missed" };

export function RemindersCard({ series, idByDate, i, id }) {
  const counted = series.filter((d) => d.medsTaken);
  const allTaken = counted.filter((d) => d.medsTaken === "all").length;
  const headline = counted.length ? `All medicines taken on ${allTaken} of ${counted.length} days` : "No check-ins yet";
  return (
    <ChartCard
      i={i}
      id={id}
      title="Reminders"
      headline={headline}
      summary={`${headline} in the last 30 days.`}
      legend={
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {[["bg-success", "All taken"], ["bg-warning", "Some or unclear"], ["bg-danger", "Missed"], ["bg-primary-soft", "No check-in"]].map(([cls, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`inline-block h-3 w-3 rounded-sm ${cls}`} /> {label}
            </span>
          ))}
        </span>
      }
    >
      <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1" role="list" aria-label="Last 30 days of medicines">
        {series.map((day) => {
          const id = idByDate.get(day.date);
          const label = `${day.date}: ${day.medsTaken ? SQUARE_WORD[day.medsTaken] : "no check-in"}`;
          const square = (
            <span
              role="listitem"
              title={label}
              aria-label={label}
              className={`block aspect-square w-full rounded-[5px] ${SQUARE[day.medsTaken] || "bg-primary-soft"}`}
            />
          );
          return id ? (
            <Link key={day.date} to={`/family/day/${id}`} aria-label={`Open ${day.date}`} className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {square}
            </Link>
          ) : (
            <span key={day.date}>{square}</span>
          );
        })}
      </div>
    </ChartCard>
  );
}

export function MoodCard({ series, days, i, id }) {
  const W = 300;
  const H = 80;
  const pts = series
    .map((d, n) => ({ n, mood: days.get(d.date) ? moodOf(days.get(d.date)) : null }))
    .filter((p) => p.mood);
  const usual = median(pts.map((p) => p.mood.score));
  const x = (n) => 8 + (n / Math.max(series.length - 1, 1)) * (W - 16);
  const y = (s) => H - 8 - (s / 4) * (H - 16);
  const lowDays = pts.filter((p) => p.mood.score <= 1).length;
  const headline = pts.length ? `Low on ${lowDays} of ${pts.length} days` : "Not enough to show yet";
  // Break the line where a day has no check-in.
  const segments = [];
  let current = [];
  pts.forEach((p, k) => {
    if (k > 0 && p.n !== pts[k - 1].n + 1) {
      segments.push(current);
      current = [];
    }
    current.push(p);
  });
  if (current.length) segments.push(current);
  return (
    <ChartCard i={i} id={id} title="Mood" headline={headline} summary={`Mood over the last 30 days: ${headline}. Usual is ${usual === null ? "unknown" : usual >= 3 ? "good" : usual >= 2 ? "okay" : "low"}.`}
      legend="Dashed band: how they usually are">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-20 w-full" role="img" aria-hidden>
        {usual !== null && (
          <g>
            <rect x="0" y={y(usual + 0.7)} width={W} height={y(usual - 0.7) - y(usual + 0.7)} className="fill-primary-soft" />
            <line x1="0" x2={W} y1={y(usual + 0.7)} y2={y(usual + 0.7)} strokeDasharray="4 4" className="stroke-ink-muted" strokeWidth="1" />
            <line x1="0" x2={W} y1={y(usual - 0.7)} y2={y(usual - 0.7)} strokeDasharray="4 4" className="stroke-ink-muted" strokeWidth="1" />
          </g>
        )}
        {segments.map((seg, k) => (
          <polyline key={k} fill="none" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={seg.map((p) => `${x(p.n)},${y(p.mood.score)}`).join(" ")} />
        ))}
        {pts.map((p) => (
          <circle key={p.n} cx={x(p.n)} cy={y(p.mood.score)} r="3" className="fill-primary" />
        ))}
      </svg>
    </ChartCard>
  );
}

export function PainCard({ series, days, i, id }) {
  const buckets = weeklyPain(series.map((d) => d.date), days);
  const total = buckets.reduce((s, b) => s + b.count, 0);
  const headline = total === 0 ? "No pain mentioned" : `Pain mentioned on ${total} days`;
  return (
    <ChartCard i={i} id={id} title="Pain" headline={headline}
      summary={`${headline}. By week, oldest first: ${buckets.map((b) => b.count).join(", ")} days.`} legend="Days with pain, by week">
      <div className="flex h-20 items-end gap-2" aria-hidden>
        {buckets.map((b) => (
          <div key={b.to} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[13px] font-semibold">{b.count}</span>
            <span className="w-full rounded-t-md bg-warning" style={{ height: `${Math.max(4, (b.count / 7) * 100)}%` }} />
          </div>
        ))}
      </div>
    </ChartCard>
  );
}

export function OutingCard({ series, days, i, id }) {
  const last = series.slice(-14);
  const states = last.map((d) => {
    const c = days.get(d.date);
    return { date: d.date, v: !c || c.record?.wentOut === null || c.record?.wentOut === undefined ? null : Boolean(c.record.wentOut) };
  });
  const out = states.filter((s) => s.v === true).length;
  const known = states.filter((s) => s.v !== null).length;
  const headline = known ? `Went out on ${out} of the last ${known} days` : "No check-ins yet";
  return (
    <ChartCard i={i} id={id} title="Going out" headline={headline} summary={`${headline}.`}
      legend={<span>Filled: went out. Ring: stayed in.</span>}>
      <div className="flex justify-between" aria-hidden>
        {states.map((s) => (
          <span
            key={s.date}
            className={`inline-block h-4 w-4 rounded-full ${s.v === true ? "bg-primary" : s.v === false ? "border-2 border-primary bg-surface" : "bg-primary-soft"}`}
          />
        ))}
      </div>
    </ChartCard>
  );
}

export function SpeakingCard({ series, days, i, id }) {
  const W = 300;
  const H = 70;
  const values = series.map((d, n) => ({ n, v: days.get(d.date) ? wordsPerAnswer(days.get(d.date)) : null })).filter((p) => p.v !== null);
  const usual = usualWords([...days.values()]);
  const recent = median(values.slice(-3).map((p) => p.v));
  const max = Math.max(10, ...values.map((p) => p.v), usual || 0);
  const x = (n) => 8 + (n / Math.max(series.length - 1, 1)) * (W - 16);
  const y = (v) => H - 8 - (v / max) * (H - 16);
  const headline =
    recent === null ? "Not enough to show yet" : `About ${Math.round(recent)} words per answer lately`;
  return (
    <ChartCard i={i} id={id} title="Speaking less" headline={headline}
      summary={`${headline}. Usual is about ${usual === null ? "unknown" : Math.round(usual)} words.`}
      legend={usual !== null ? `Dashed line: usual ~${Math.round(usual)} words` : null}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-[70px] w-full" aria-hidden>
        {usual !== null && <line x1="0" x2={W} y1={y(usual)} y2={y(usual)} strokeDasharray="4 4" className="stroke-ink-muted" strokeWidth="1" />}
        {values.length > 1 && (
          <polyline fill="none" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={values.map((p) => `${x(p.n)},${y(p.v)}`).join(" ")} />
        )}
        {values.map((p) => (
          <circle key={p.n} cx={x(p.n)} cy={y(p.v)} r="2.5" className="fill-primary" />
        ))}
      </svg>
    </ChartCard>
  );
}

// Which chart backs which alert. An alert row on the dashboard links here.
export const CHART_FOR_ALERT = {
  medicine_missed: "reminders",
  reminder: "reminders",
  mood: "mood",
  loneliness: "mood",
  pain_repeating: "pain",
  not_going_out: "outing",
  speaking_less: "speaking",
};
export const chartId = (key) => `chart-${key}`;

const CHARTS = [
  ["reminders", RemindersCard],
  ["mood", MoodCard],
  ["pain", PainCard],
  ["outing", OutingCard],
  ["speaking", SpeakingCard],
];

// Charts behind a current alert show first; the quiet ones wait behind
// "Show all charts" at the bottom. With no alerts, Reminders stays open.
export default function Trends({ series, checkins, idByDate, alerts = [] }) {
  const [all, setAll] = useState(false);
  const days = byDate(checkins);
  const flagged = new Set(alerts.map((a) => CHART_FOR_ALERT[a.type]).filter(Boolean));
  if (flagged.size === 0) flagged.add("reminders");
  const open = CHARTS.filter(([key]) => flagged.has(key));
  const quiet = CHARTS.filter(([key]) => !flagged.has(key));
  const shown = all ? [...open, ...quiet] : open;
  return (
    <div className="flex flex-col gap-3">
      {shown.map(([key, Chart], n) => (
        <Chart key={key} id={chartId(key)} series={series} days={days} idByDate={idByDate} i={n} />
      ))}
      {quiet.length > 0 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-button border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {all ? "Show fewer charts" : `Show ${quiet.length} more chart${quiet.length === 1 ? "" : "s"} (nothing unusual)`}
          {all ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </button>
      )}
    </div>
  );
}