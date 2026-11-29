import { Delete } from "lucide-react";

// Large on-screen number pad for the parent link screen.
// Keys are 72 px+ tall with big digits; the parent owns the digit display.
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export default function NumberPad({ onDigit, onBackspace, disabled }) {
  return (
    <div className="grid w-full grid-cols-3 gap-3" role="group" aria-label="Number pad">
      {KEYS.map((key, i) => {
        if (key === "") return <span key={`empty-${i}`} aria-hidden />;
        if (key === "back") {
          return (
            <button
              key="back"
              type="button"
              onClick={onBackspace}
              disabled={disabled}
              aria-label="Delete last digit"
              className="inline-flex min-h-[72px] items-center justify-center rounded-button border border-border bg-surface text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
            >
              <Delete size={32} aria-hidden />
            </button>
          );
        }
        return (
          <button
            key={key}
            type="button"
            onClick={() => onDigit(key)}
            disabled={disabled}
            aria-label={`Digit ${key}`}
            className="inline-flex min-h-[72px] items-center justify-center rounded-button border border-border bg-surface text-3xl font-bold text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {key}
          </button>
        );
      })}
    </div>
  );
}
