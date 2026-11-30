import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import { focusRing } from "./OnbScreen.jsx";

// A time field in the app's own design. It looks like the other fields and shows
// the time as "8:00 AM"; tapping it opens a bottom sheet with hour, minute and
// AM/PM columns instead of the browser's picker. The value stays "HH:mm"
// (24 hours), the same as a native time input, and onChange gets
// { target: { value } } so it drops in where an input was.
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const BASE_MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

function parts(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value || "");
  const h24 = m ? Math.min(23, Number(m[1])) : 8;
  const min = m ? Math.min(59, Number(m[2])) : 0;
  return { h12: h24 % 12 || 12, min, pm: h24 >= 12 };
}

function join({ h12, min, pm }) {
  const h24 = (h12 % 12) + (pm ? 12 : 0);
  return `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function formatTime(value) {
  if (!/^\d{1,2}:\d{2}$/.test(value || "")) return "";
  const p = parts(value);
  return `${p.h12}:${String(p.min).padStart(2, "0")} ${p.pm ? "PM" : "AM"}`;
}

function Column({ label, items, selected, onPick, format = (x) => x }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current && ref.current.querySelector('[aria-pressed="true"]');
    if (el) ref.current.scrollTop = el.offsetTop - ref.current.clientHeight / 2 + el.clientHeight / 2;
  }, []);
  return (
    <div ref={ref} role="group" aria-label={label} className="relative flex h-[216px] flex-1 flex-col gap-1.5 overflow-y-auto rounded-card bg-primary-soft p-1.5">
      {items.map((it) => (
        <button
          key={String(it)}
          type="button"
          aria-pressed={it === selected}
          onClick={() => onPick(it)}
          className={`inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-button text-xl font-semibold transition-colors duration-150 ${
            it === selected ? "bg-primary text-white" : "text-ink hover:bg-surface"
          } ${focusRing}`}
        >
          {format(it)}
        </button>
      ))}
    </div>
  );
}

export default function TimeField({ id, label, value, onChange, className = "", ariaLabel, title = "Pick a time" }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(parts(value));
  const minutes = BASE_MINUTES.includes(draft.min) ? BASE_MINUTES : [...BASE_MINUTES, draft.min].sort((a, b) => a - b);

  function openSheet() {
    setDraft(parts(value));
    setOpen(true);
  }
  function done() {
    onChange({ target: { value: join(draft) } });
    setOpen(false);
  }

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={openSheet}
        className={`flex h-14 w-full items-center justify-between rounded-button border border-border bg-surface px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary-soft`}
      >
        <span className={value ? "" : "text-ink-muted"}>{formatTime(value) || "Choose a time"}</span>
        <Clock size={20} aria-hidden />
      </button>
      {open && (
        <BottomSheet
          title={title}
          onClose={() => setOpen(false)}
          footer={
            <button
              type="button"
              onClick={done}
              className={`inline-flex h-14 w-full items-center justify-center rounded-button bg-primary px-6 text-base font-semibold text-white transition-transform duration-150 hover:bg-primary-pressed active:scale-[0.98] ${focusRing}`}
            >
              Done
            </button>
          }
        >
          <p aria-live="polite" className="m-0 mb-3 text-center font-display text-[40px] font-semibold leading-none">
            {formatTime(join(draft))}
          </p>
          <div className="flex gap-2">
            <Column label="Hour" items={HOURS} selected={draft.h12} onPick={(h12) => setDraft((d) => ({ ...d, h12 }))} />
            <Column label="Minute" items={minutes} selected={draft.min} onPick={(min) => setDraft((d) => ({ ...d, min }))} format={(m) => String(m).padStart(2, "0")} />
            <Column label="AM or PM" items={["AM", "PM"]} selected={draft.pm ? "PM" : "AM"} onPick={(v) => setDraft((d) => ({ ...d, pm: v === "PM" }))} />
          </div>
        </BottomSheet>
      )}
    </div>
  );
}