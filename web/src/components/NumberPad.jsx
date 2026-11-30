import { Delete } from "lucide-react";
import { buzz } from "../lib/haptics.js";

// iPhone-style number keypad for the loved one's link screen: a frosted glass tray,
// that slides up from the bottom like the system keyboard and sticks there.`n// Translucent white keys with the digit and its letters, the 0 in the middle and a
// backspace key without a background. Keys are 72 px tall, so they stay easy
// to hit. The screen owns the digits.
const KEYS = [
  ["1", ""],
  ["2", "ABC"],
  ["3", "DEF"],
  ["4", "GHI"],
  ["5", "JKL"],
  ["6", "MNO"],
  ["7", "PQRS"],
  ["8", "TUV"],
  ["9", "WXYZ"],
  null,
  ["0", ""],
  "back",
];
const focusCls =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50";
const keyCls = `flex min-h-[72px] flex-col items-center justify-center rounded-[8px] bg-keypad-key text-ink shadow-[0_1px_0_rgba(28,28,97,0.35)] transition-colors duration-75 active:bg-keypad-down ${focusCls}`;

export default function NumberPad({ onDigit, onBackspace, disabled, deleteLabel = "Delete" }) {
  return (
    <div
      className="keypad-rise sticky -bottom-8 z-10 -mx-4 -mb-8 mt-auto grid select-none auto-rows-[72px] grid-cols-3 gap-x-[6px] gap-y-[10px] rounded-t-[24px] border-t border-white/60 bg-keypad-tray px-[8px] pb-[max(2.25rem,env(safe-area-inset-bottom))] pt-[44px] backdrop-blur-2xl backdrop-saturate-150"
      role="group"
      aria-label="Number pad"
    >
      {KEYS.map((key, i) => {
        if (key === null) return <span key={`empty-${i}`} aria-hidden />;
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
              className={`flex min-h-[72px] items-center justify-center rounded-[8px] text-ink transition-colors duration-75 active:bg-keypad-down ${focusCls}`}
            >
              <Delete size={30} strokeWidth={1.75} aria-hidden />
            </button>
          );
        }
        const [digit, letters] = key;
        return (
          <button
            key={digit}
            type="button"
            onClick={() => {
              buzz();
              onDigit(digit);
            }}
            disabled={disabled}
            aria-label={digit}
            className={keyCls}
          >
            <span className="text-[34px] font-normal leading-[34px]">{digit}</span>
            {letters && (
              <span aria-hidden className="mt-[2px] text-[11px] font-bold leading-[11px] tracking-[0.18em]">
                {letters}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}