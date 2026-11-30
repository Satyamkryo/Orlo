import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { getConfig } from "../api.js";
import { fill } from "../i18n/lines.js";
import { classifyReminderReply } from "../checkin/reminderReply.js";
import { getBrowserProvider, getProvider } from "../speech/index.js";
import { MAX_SNOOZES } from "../lib/reminders.js";
import { buzz } from "../lib/haptics.js";
import Owl from "./Owl.jsx";
import { ReminderIcon } from "./ReminderList.jsx";

// Full-screen card over the Talk screen when a reminder is due: Orlo speaks
// the line (chime first), big Done and Later buttons, and a voice answer works
// too. Rendered inside the phone screen when there is one.
export default function ReminderPrompt({ prompt, lines, lang, parent, onDone, onLater }) {
  const anchor = useRef(null);
  const [target, setTarget] = useState(null);
  const [speaking, setSpeaking] = useState(true);
  const reminder = prompt.reminder;
  const line = fill(lines.ui_reminder, { parent, label: reminder.label });
  const canSnooze = (prompt.snoozes || 0) < MAX_SNOOZES;

  useLayoutEffect(() => {
    setTarget((anchor.current && anchor.current.closest(".phone-screen")) || document.body);
  }, []);

  // Chime, say it, then listen once for "done" or "later".
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let provider = getBrowserProvider();
      try {
        const cfg = await getConfig();
        if (cfg && cfg.sarvamEnabled) provider = getProvider({ sarvamEnabled: true });
      } catch {
        // Browser voice.
      }
      try {
        provider.chime();
        await provider.speak(line, { lang });
      } catch {
        // Text stays on screen.
      }
      if (cancelled) return;
      setSpeaking(false);
      try {
        const result = await provider.listenAnswer({ lang });
        if (cancelled || result.status !== "heard") return;
        const verdict = classifyReminderReply(result.transcript, lines, lang);
        if (verdict === "done") onDone("voice");
        else if (verdict === "later" && canSnooze) onLater("voice");
      } catch {
        // Buttons still work.
      }
    })();
    return () => {
      cancelled = true;
    };
    // One run per prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt.key]);

  const inPhone = target && target !== document.body;
  const node = (
    <div
      role="alertdialog"
      aria-label={line}
      lang={lang}
      className={`${inPhone ? "absolute inset-x-0 bottom-0 top-[62px]" : "fixed inset-0"} z-20 flex flex-col items-center overflow-y-auto bg-bg px-4 pb-8 pt-4 text-center anim-fade`}
    >
      <div className="mt-2 w-[min(38cqw,150px)]">
        <Owl pose={speaking ? "speaking" : "idle"} className="h-auto w-full" />
      </div>
      <span className="mt-5 inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-butter text-ink shadow-card">
        <ReminderIcon type={reminder.type} size={36} />
      </span>
      <p aria-live="assertive" className="m-0 mt-4 text-[28px] font-semibold leading-[38px]">{line}</p>
      {reminder.note && <p className="m-0 mt-2 text-2xl leading-8 text-ink-muted">{reminder.note}</p>}
      <div className="mt-auto flex w-full flex-col gap-4 pt-6">
        <button
          type="button"
          onClick={() => { buzz(); onDone("tap"); }}
          className="inline-flex min-h-[88px] w-full items-center justify-center gap-3 rounded-button bg-success px-6 text-[26px] font-bold text-white transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <Check size={32} aria-hidden /> {lines.ui_reminder_done}
        </button>
        {canSnooze && (
          <button
            type="button"
            onClick={() => { buzz(); onLater("tap"); }}
            className="inline-flex min-h-[88px] w-full items-center justify-center rounded-button border-2 border-primary bg-surface px-6 text-[26px] font-bold text-ink transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            {lines.ui_reminder_later}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {target ? createPortal(node, target) : null}
    </>
  );
}
