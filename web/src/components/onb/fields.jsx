import { useState } from "react";
import { CircleUser } from "lucide-react";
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

// A small menu under a field that offers demo values while the field is focused
// and empty, like the browser's own suggestion list. Nothing is written on the
// screen until the field is tapped; picking one only fills the field.
export function SuggestMenu({ items, onPick }) {
  return (
    <div role="listbox" className="absolute left-3 top-full z-20 mt-1.5 min-w-[160px] overflow-hidden rounded-[10px] bg-ink text-white shadow-card">
      {items.map((s) => (
        <button
          key={s}
          type="button"
          role="option"
          aria-selected="false"
          onPointerDown={(e) => {
            e.preventDefault();
            onPick(s);
          }}
          className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium focus:outline-none"
        >
          <CircleUser size={16} aria-hidden />
          {s}
        </button>
      ))}
    </div>
  );
}

// Label above a 56 px input. `suggestions` offers demo values in a menu while the
// field is focused and empty. The browser's own autofill is off: it would offer
// the visitor's real name.
export function TextField({ id, label, helper, className = "", suggestions, ...rest }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          className={inputCls}
          autoComplete="off"
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            if (rest.onFocus) rest.onFocus(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            if (rest.onBlur) rest.onBlur(e);
          }}
        />
        {suggestions && focused && !rest.value && (
          <SuggestMenu items={suggestions} onPick={(v) => rest.onChange && rest.onChange({ target: { value: v } })} />
        )}
      </div>
      {helper && <p className="mt-1.5 text-sm text-ink-muted">{helper}</p>}
    </div>
  );
}