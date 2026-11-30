import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, History, Phone } from "lucide-react";
import { getProfile } from "../api.js";
import { useCheckin } from "../checkin/useCheckin.js";
import { useReminders } from "../checkin/useReminders.js";
import { fill, getLines } from "../i18n/lines.js";
import { languageName } from "../lib/languages.js";
import { remindersOf } from "../lib/reminders.js";
import { enablePush, pushPermission, refreshPush } from "../lib/push.js";
import Notice from "../components/Notice.jsx";
import Caption from "../components/Caption.jsx";
import MicButton from "../components/MicButton.jsx";
import YesNoButtons from "../components/YesNoButtons.jsx";
import UrgentBanner from "../components/UrgentBanner.jsx";
import ReminderPrompt from "../components/ReminderPrompt.jsx";

// Talk screen (spec 3.6): Orlo is the button. The state machine decides what
// is on screen; this file only maps it to a look.
const focus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

function micStateFor(phase, line) {
  switch (phase) {
    case "idle":
      return "idle";
    case "speak":
      if (line === "retry_noise") return "retry";
      if (line === "retry_silence") return "idle";
      return "orlo-speaking";
    case "listen":
    case "listenConfirm":
      return "listening";
    case "save":
    case "saveError":
      return "processing";
    case "done":
      return "done";
    default:
      return "idle";
  }
}

export default function ParentTalk() {
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [typedText, setTypedText] = useState("");
  const checkin = useCheckin(profile);
  const { state } = checkin;
  const phase = state.phase;
  const line = state.say ? state.say.line : null;
  const lang = (profile && profile.language) || "en-IN";
  const lines = getLines(lang);
  const parent = (profile && profile.parentCallName) || "";
  const child = (profile && profile.childName) || "your family";
  const vars = { parent, child };
  // Reminders wait while a check-in is running, and come back once it is finished.
  const reminders = useReminders(profile, phase !== "idle" && phase !== "done");
  // Background reminders: once allowed, the phone rings even when Orlo is closed.
  const [pushState, setPushState] = useState(pushPermission);
  const hasReminders = remindersOf(profile).length > 0;
  useEffect(() => {
    if (profile) refreshPush(lang, lines);
    // Refresh when the language changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, lang]);
  async function turnOnPush() {
    setPushState(await enablePush(lang, lines));
  }

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((p) => !cancelled && setProfile(p))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // A failed save is retried quietly: the loved one never sees an error.
  useEffect(() => {
    if (phase !== "saveError") return undefined;
    const t = setTimeout(checkin.retrySave, 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const urgentActive = phase === "urgent" || (phase === "speak" && (line === "urgent" || line === "safety"));
  const confirmSpeaking = phase === "speak" && (line === "confirm_med_yes" || line === "confirm_med_no");
  const showButtons = phase === "buttons" || phase === "listenConfirm";
  const smallOwl = showButtons || confirmSpeaking || phase === "speak" && line === "use_buttons";
  const micBlocked = Boolean(checkin.micError);
  const micState = micBlocked && phase === "idle" ? "idle" : micStateFor(phase, line);
  const listening = phase === "listen" || phase === "listenConfirm";
  const saying = phase === "idle" ? lines.tap_to_talk : phase === "save" || phase === "saveError" ? lines.ui_one_moment : checkin.caption;
  const ownerLabel =
    phase === "idle" ? lines.tap_to_talk : listening ? lines.ui_listening : phase === "done" ? lines.closing && fill(lines.closing, vars) : saying;

  function tapOwl() {
    if (phase === "idle") checkin.start();
    else if (listening) checkin.stopListening();
  }

  return (
    <main className="relative flex min-h-full flex-col" lang={lang}>
      {urgentActive && <div aria-hidden className="pointer-events-none absolute -inset-x-4 -bottom-8 -top-[66px] bg-danger-soft" />}

      <header className="relative z-10 flex min-h-[72px] items-center justify-between">
        <span className="font-display text-2xl font-semibold leading-none tracking-[-0.01em]">orlo</span>
        <div className="flex items-center gap-2">
          <span className="rounded-pill bg-butter px-3 py-1 text-2xl font-semibold leading-8">{languageName(lang).native}</span>
          <Link
            to="/parent/history"
            aria-label={lines.history_link}
            className={`inline-flex h-[72px] w-[72px] items-center justify-center rounded-full border border-border bg-surface text-ink shadow-sm active:scale-[0.97] ${focus}`}
          >
            <History size={28} aria-hidden />
          </Link>
        </div>
      </header>

      {loadError && (
        <div className="relative z-10 mt-2">
          <Notice tone="danger" size="large">{lines.ui_one_moment}</Notice>
        </div>
      )}

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5 py-3 text-center">
        {urgentActive ? (
          <UrgentBanner
            childName={profile && profile.childName}
            childPhone={profile && profile.childPhone}
            lines={lines}
            lang={lang}
            speaking={phase === "speak"}
            onContinue={checkin.continueUrgent}
          />
        ) : (
          <>
            <MicButton
              micState={micState}
              small={smallOwl}
              dim={micBlocked || (line === "retry_noise" && phase === "speak")}
              micBlocked={micBlocked}
              onTap={tapOwl}
              label={ownerLabel}
            />
            <Caption
              text={saying}
              reveal={phase === "speak" ? checkin.captionReveal : null}
              said={phase === "listenConfirm" || confirmSpeaking ? checkin.said : ""}
              interim={listening ? checkin.interim : ""}
              youSaid={lines.ui_you_said}
              lang={lang}
            />
            {listening && !checkin.typedMode && (
              <button
                type="button"
                onClick={checkin.stopListening}
                className={`inline-flex min-h-[72px] items-center rounded-button px-6 text-2xl font-semibold text-ink-muted underline ${focus}`}
              >
                {lines.ui_tap_done}
              </button>
            )}
          </>
        )}
      </section>

      {!urgentActive && (
        <footer className="relative z-10 flex flex-col gap-4 pb-1">
          {checkin.state.showCall && profile && profile.childPhone && (
            <a
              href={`tel:${profile.childPhone}`}
              className={`inline-flex min-h-[96px] w-full items-center justify-center gap-3 rounded-button bg-primary px-5 text-2xl font-bold text-white active:scale-[0.98] ${focus}`}
            >
              <Phone size={28} aria-hidden /> {fill(lines.call_child, { child: profile.childName })}
            </a>
          )}
          {micBlocked && !showButtons && <Notice size="large">{lines.ui_mic_notice}</Notice>}
          {showButtons && <YesNoButtons yesLabel={lines.ui_yes} noLabel={lines.ui_no} onSelect={checkin.tapButton} lang={lang} />}

          {listening && !checkin.typedMode && (
            <button
              type="button"
              onClick={() => checkin.setTypedMode(true)}
              className={`mx-auto inline-flex min-h-[72px] items-center rounded-button px-4 text-2xl text-ink-muted underline ${focus}`}
            >
              {lines.ui_type_instead}
            </button>
          )}
          {checkin.typedMode && listening && (
            <form
              className="flex w-full gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                checkin.submitTyped(typedText);
                setTypedText("");
              }}
            >
              <input
                aria-label={lines.ui_type_instead}
                className="h-[72px] min-w-0 flex-1 rounded-button border border-border bg-surface px-4 text-2xl text-ink focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary-soft"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
              />
              <button
                type="submit"
                className={`inline-flex h-[72px] items-center rounded-button bg-primary px-5 text-2xl font-bold text-white ${focus}`}
              >
                {lines.ui_ok}
              </button>
            </form>
          )}
          {phase === "idle" && hasReminders && pushState === "default" && (
            <button
              type="button"
              onClick={turnOnPush}
              className={`inline-flex min-h-[72px] w-full items-center justify-center gap-3 rounded-button border-2 border-primary bg-surface px-5 text-2xl font-semibold text-ink active:scale-[0.98] ${focus}`}
            >
              <BellRing size={28} aria-hidden /> {lines.ui_push_on}
            </button>
          )}          {phase === "done" && (
            <button
              type="button"
              onClick={checkin.retry}
              className={`mx-auto inline-flex min-h-[72px] items-center rounded-button px-4 text-2xl font-semibold text-ink-muted underline ${focus}`}
            >
              {lines.ui_talk_again}
            </button>
          )}
        </footer>
      )}

      {reminders.prompt && profile && (
        <ReminderPrompt
          key={reminders.prompt.key}
          prompt={reminders.prompt}
          lines={lines}
          lang={lang}
          parent={parent}
          onDone={reminders.done}
          onLater={reminders.later}
        />
      )}
    </main>
  );
}
