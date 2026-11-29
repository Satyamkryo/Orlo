import { ChevronRight } from "lucide-react";

// Grouped white list of 56 px rows (spec 3.6 Settings).
export function SettingsGroup({ title, note, children }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h2 className="m-0 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-muted">{title}</h2>
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <ul className="m-0 list-none divide-y divide-border p-0">{children}</ul>
      </div>
      {note && <p className="m-0 px-1 text-[13px] text-ink-muted">{note}</p>}
    </section>
  );
}

const rowCls =
  "flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

export function SettingsRow({ label, value, onClick, children }) {
  const body = (
    <>
      <span className="text-base">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-sm text-ink-muted">
        <span className="truncate">{value}</span>
        {onClick && <ChevronRight size={18} aria-hidden className="shrink-0" />}
      </span>
    </>
  );
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} className={`${rowCls} hover:bg-primary-soft`}>
          {body}
        </button>
      ) : (
        <div className={rowCls}>{children || body}</div>
      )}
    </li>
  );
}
