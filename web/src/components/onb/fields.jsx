import { focusRing } from "./OnbScreen.jsx";

// Chip: navy fill with white text when selected.
export function Chip({ selected, onClick, children, className = "" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-pill border px-4 text-base font-semibold transition-colors duration-150 active:scale-[0.98] ${
        selected ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:bg-primary-soft"
      } ${focusRing} ${className}`}
    >
      {children}
    </button>
  );
}

export const inputCls =
  "h-14 w-full rounded-button border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary-soft";

// Demo values to tap instead of typing: yellow pills under a field, shown while
// the field is empty. They only fill the field; nothing is sent.
export function Suggestions({ items, onPick }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Demo suggestions">
      <span className="text-sm text-ink-muted">Demo:</span>
      {items.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onPick(s)}
          className={`rounded-pill bg-butter px-3 py-1.5 text-sm font-semibold text-ink transition-transform duration-150 active:scale-[0.96] ${focusRing}`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

// Label above a 56 px input. `suggestions` adds demo pills while it is empty.
// The browser's own autofill is off: it would offer the visitor's real name.
export function TextField({ id, label, helper, className = "", suggestions, ...rest }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <input id={id} className={inputCls} autoComplete="off" {...rest} />
      {suggestions && !rest.value && (
        <Suggestions items={suggestions} onPick={(v) => rest.onChange && rest.onChange({ target: { value: v } })} />
      )}
      {helper && <p className="mt-1.5 text-sm text-ink-muted">{helper}</p>}
    </div>
  );
}
