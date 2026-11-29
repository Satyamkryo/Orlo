import { Delete } from "lucide-react";
import { buzz } from "../lib/haptics.js";

// UPI-PIN style number pad for the loved one's link screen: 3x4 keys, at
// least 80 px tall, 32 px digits, white on cream, darker while pressed, and a
// 20 ms vibration. The screen owns the digits.
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
const keyCls =
  "inline-flex min-h-[80px] items-center justify-center rounded-button border border-border bg-surface text-[32px] font-semibold text-ink shadow-sm transition-colors duration-100 active:bg-border focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50";

export default function NumberPad({ onDigit, onBackspace, disabled, deleteLabel = "Delete" }) {
  return (
    <div className="grid w-full grid-cols-3 gap-3" role="group" aria-label="Number pad">
      {KEYS.map((key, i) => {
        if (key === "") return <span key={`empty-${i}`} aria-hidden />;
        if (key === "back") {
          return (
            <button
              key="back"
              type="button"
              onClick={() => {
                buzz();
                onBackspace();
              }}
              disabled={disabled}
              aria-label={deleteLabel}
              className={keyCls}
            >
              <Delete size={32} aria-hidden />
            </button>
          );
        }
        return (
          <button
            key={key}
            type="button"
            onClick={() => {
              buzz();
              onDigit(key);
            }}
            disabled={disabled}
            aria-label={key}
            className={keyCls}
          >
            {key}
          </button>
        );
      })}
    </div>
  );
}
