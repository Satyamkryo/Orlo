import { Link } from "react-router-dom";

const SQUARE = {
  all: "bg-success",
  some: "bg-warning",
  unclear: "bg-warning",
  none: "bg-danger",
};

export default function DayStrip({ series, idByDate }) {
  return (
    <div>
      <div className="grid grid-cols-10 gap-1.5" role="list" aria-label="Last 30 days">
        {series.map((day) => {
          const id = idByDate?.get(day.date);
          const color = SQUARE[day.medsTaken] || "bg-surface-muted border border-border";
          const label = `${day.date}: medicine ${day.medsTaken || "unknown"}${day.pain ? ", pain" : ""}`;
          const square = (
            <span
              className={`relative block aspect-square w-full rounded-md ${color}`}
              title={label}
              aria-label={label}
              role="listitem"
            >
              {day.pain && (
                <span
                  aria-hidden
                  className="absolute left-1/2 top-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-ink"
                />
              )}
            </span>
          );
          return id ? (
            <Link key={day.date} to={`/family/day/${id}`} aria-label={`Open ${day.date}`}>
              {square}
            </Link>
          ) : (
            <span key={day.date}>{square}</span>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-success" /> All taken
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-warning" /> Some / unclear
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-danger" /> Missed
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-ink" /> Pain
        </li>
      </ul>
    </div>
  );
}
