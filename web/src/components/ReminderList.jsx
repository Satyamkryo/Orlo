import { useState } from "react";
import { Pill, Droplets, Utensils, Footprints, Dumbbell, Droplet, HeartPulse, CalendarClock, Phone, Bell, Plus, Trash2, RefreshCw } from "lucide-react";
import BottomSheet from "./onb/BottomSheet.jsx";
import { Chip, TextField } from "./onb/fields.jsx";
import TimeField from "./onb/TimeField.jsx";
import { focusRing } from "./onb/OnbScreen.jsx";
import { refreshReminderQuestions } from "../api.js";
import {
  REMINDER_TYPES, TIME_PRESETS, ALL_DAYS, typeLabel, dayLetter, dayName, timeLabel, daysLabel, newReminderId,
} from "../lib/reminders.js";

const ICONS = {
  medicine: Pill,
  water: Droplets,
  meal: Utensils,
  walk: Footprints,
  exercise: Dumbbell,
  sugar_check: Droplet,
  bp_check: HeartPulse,
  appointment: CalendarClock,
  call: Phone,
  custom: Bell,
};

export function ReminderIcon({ type, size = 22, className = "" }) {
  const Icon = ICONS[type] || Bell;
  return <Icon size={size} aria-hidden className={className} />;
}

function whenLabel(r) {
  const times = r.times.map(timeLabel).join(", ");
  return `${times} · ${r.date ? r.date : daysLabel(r.days)}`;
}

// Orlo's questions about one reminder (spec 2.25). Read-only; Refresh asks
// the server to rebuild them now (templates when no key is set).
function ReminderQuestions({ reminder, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const questions = Array.isArray(reminder.questions) ? reminder.questions : [];

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const { reminder: updated } = await refreshReminderQuestions(reminder.id);
      onUpdated(updated);
    } catch (e) {
      setError(e.message || "Could not make questions.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-border px-4 py-3">
      {questions.length > 0 ? (
        <ul className="m-0 list-none p-0">
          {questions.map((q) => (
            <li key={q.id} className="mt-1 text-base leading-6 first:mt-0">
              “{q.text}”
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-ink-muted">Orlo&apos;s questions appear after you save.</p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={refresh}
          disabled={busy}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-button border border-border px-3 text-sm font-semibold text-ink hover:bg-primary-soft disabled:opacity-50 ${focusRing}`}
        >
          <RefreshCw size={16} aria-hidden />
          {busy ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error && <p className="m-0 mt-1 text-sm text-ink-muted">{error}</p>}
    </div>
  );
}

function ReminderSheet({ initial, onSave, onClose }) {
  const [type, setType] = useState(initial.type);
  const [label, setLabel] = useState(initial.label);
  const [note, setNote] = useState(initial.note || "");
  const [times, setTimes] = useState(initial.times);
  const [custom, setCustom] = useState(false);
  const [customTime, setCustomTime] = useState("10:00");
  const [days, setDays] = useState(initial.days || ALL_DAYS);
  const [date, setDate] = useState(initial.date || "");
  const isAppointment = type === "appointment";
  const valid = label.trim().length > 0 && times.length > 0 && (!isAppointment || date);

  function pickType(id) {
    const meta = REMINDER_TYPES.find((t) => t.id === id);
    // Fill a sensible label, but never overwrite one the family typed.
    const untouched = !label.trim() || REMINDER_TYPES.some((t) => t.defaultLabel && t.defaultLabel === label);
    setType(id);
    if (untouched) setLabel(meta.defaultLabel);
  }
  function toggleTime(t) {
    setTimes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t].sort()));
  }
  function toggleDay(d) {
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));
  }
  function save() {
    onSave({
      ...initial,
      type,
      label: label.trim(),
      times: [...times].sort(),
      days: isAppointment ? ALL_DAYS : days.length ? days : ALL_DAYS,
      ...(isAppointment ? { date } : { date: undefined }),
      note: note.trim() || undefined,
    });
  }

  return (
    <BottomSheet
      title={initial.fresh ? "Add reminder" : "Edit reminder"}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!valid}
          onClick={save}
          className={`inline-flex h-14 w-full items-center justify-center rounded-button bg-primary text-base font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-40 ${focusRing}`}
        >
          {initial.fresh ? "Add reminder" : "Save"}
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
          {REMINDER_TYPES.map((t) => (
            <Chip key={t.id} selected={type === t.id} onClick={() => pickType(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
        <TextField id="rem-label" label="Name" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={type === "medicine" ? "e.g. BP tablet" : "e.g. Evening walk"} />
        <TextField id="rem-note" label={type === "medicine" ? "Dose or note (optional)" : "Note (optional)"} value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === "medicine" ? "e.g. 1 tablet, after food" : ""} />
        <div>
          <p className="mb-1.5 text-sm font-semibold">Time</p>
          <div className="flex flex-wrap gap-2">
            {TIME_PRESETS.map((p) => (
              <Chip key={p.id} selected={times.includes(p.time)} onClick={() => toggleTime(p.time)}>
                {p.label} {timeLabel(p.time)}
              </Chip>
            ))}
            <Chip selected={custom} onClick={() => setCustom((c) => !c)}>Custom</Chip>
          </div>
          {custom && (
            <div className="mt-3 flex items-end gap-2">
              <TimeField id="rem-custom" label="Custom time" value={customTime} onChange={(e) => setCustomTime(e.target.value)} className="flex-1" />
              <button
                type="button"
                onClick={() => customTime && !times.includes(customTime) && setTimes([...times, customTime].sort())}
                className={`inline-flex h-14 items-center rounded-button border border-primary px-4 font-semibold text-ink ${focusRing}`}
              >
                Add time
              </button>
            </div>
          )}
          {times.length > 0 && (
            <p className="mt-2 text-sm text-ink-muted">Reminds at {times.map(timeLabel).join(", ")}</p>
          )}
        </div>
        {isAppointment ? (
          <TextField id="rem-date" label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        ) : (
          <div>
            <p className="mb-1.5 text-sm font-semibold">Days</p>
            <div className="flex gap-1.5" role="group" aria-label="Days">
              {ALL_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={days.includes(d)}
                  aria-label={dayName(d)}
                  onClick={() => toggleDay(d)}
                  className={`inline-flex h-11 min-w-0 flex-1 items-center justify-center rounded-full border text-sm font-semibold ${
                    days.includes(d) ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink"
                  } ${focusRing}`}
                >
                  {dayLetter(d)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

// Reminder cards + "+ Add reminder" with the bottom sheet. Used by the
// onboarding Reminders step and by Settings. In Settings (canRefresh) each
// reminder also shows Orlo's questions about it (spec 2.25, read-only) with a
// Refresh that rebuilds them now.
export default function ReminderList({ reminders, onChange, canRefresh = false }) {
  const [editing, setEditing] = useState(null);

  function commit(next) {
    const { fresh, ...clean } = next;
    const exists = reminders.some((r) => r.id === clean.id);
    const cleaned = Object.fromEntries(Object.entries(clean).filter(([, v]) => v !== undefined));
    onChange(exists ? reminders.map((r) => (r.id === clean.id ? cleaned : r)) : [...reminders, cleaned]);
    setEditing(null);
  }

  function replace(updated) {
    onChange(reminders.map((r) => (r.id === updated.id ? updated : r)));
  }

  return (
    <div className="flex flex-col gap-3">
      {reminders.map((r) => (
        <div key={r.id} className="flex flex-col rounded-card border border-border bg-surface shadow-sm">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing(r)}
              aria-label={`Edit ${r.label}`}
              className={`flex min-h-[64px] min-w-0 flex-1 items-center gap-3 rounded-card px-4 py-3 text-left ${focusRing}`}
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-ink">
                <ReminderIcon type={r.type} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold">{r.label}</span>
                <span className="block truncate text-sm text-ink-muted">
                  {typeLabel(r.type)} · {whenLabel(r)}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChange(reminders.filter((x) => x.id !== r.id))}
              aria-label={`Remove ${r.label}`}
              className={`mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft ${focusRing}`}
            >
              <Trash2 size={20} aria-hidden />
            </button>
          </div>
          {canRefresh && <ReminderQuestions reminder={r} onUpdated={replace} />}
        </div>
      ))}
      <button
        type="button"
        onClick={() => setEditing({ id: newReminderId(), type: "medicine", label: "", times: ["08:00"], days: ALL_DAYS, fresh: true })}
        className={`inline-flex h-14 items-center justify-center gap-2 rounded-button border border-primary bg-surface text-base font-semibold text-ink active:scale-[0.98] ${focusRing}`}
      >
        <Plus size={20} aria-hidden /> Add reminder
      </button>
      {editing && <ReminderSheet key={editing.id} initial={editing} onSave={commit} onClose={() => setEditing(null)} />}
    </div>
  );
}
