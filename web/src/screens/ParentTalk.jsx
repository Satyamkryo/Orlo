import { useEffect, useState } from "react";
import { getProfile } from "../api.js";
import { useCheckin } from "../checkin/useCheckin.js";
import { getLines } from "../i18n/lines.js";
import Notice from "../components/Notice.jsx";
import Caption from "../components/Caption.jsx";
import MicButton from "../components/MicButton.jsx";
import YesNoButtons from "../components/YesNoButtons.jsx";
import { Link } from "react-router-dom";
import UrgentBanner from "../components/UrgentBanner.jsx";

function micStateFor(phase, say) {
  switch (phase) {
    case "idle":
      return "idle";
    case "speak":
      return say && say.line.startsWith("retry_") ? "retry" : "orlo-speaking";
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

function micHint(phase, say) {
  if (phase === "idle") return "Tap to talk with Orlo";
  if (phase === "speak") return "Orlo is speaking…";
  if (phase === "listen" || phase === "listenConfirm") return "Listening…";
  if (phase === "save" || phase === "saveError") return "One moment…";
  if (phase === "done") return "Done. See you tomorrow.";
  if (phase === "buttons") return "Tap an answer below";
  if (phase === "urgent") return "Telling your family…";
  if (say && say.line.startsWith("retry_")) return "Say it again";
  return "";
}

export default function ParentTalk() {
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [typedText, setTypedText] = useState("");
  const checkin = useCheckin(profile);
  const { state } = checkin;
  const lang = (profile && profile.language) || "en-IN";

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((p) => !cancelled && setProfile(p))
      .catch((e) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const micState = checkin.micError ? "disabled" : micStateFor(state.phase, state.say);
  const showButtons = state.phase === "buttons" || state.phase === "listenConfirm";
  // The urgent screen takes over as soon as an urgent word is heard, while
  // Orlo says the urgent line, and stays until the parent continues.
  const urgentSpeaking = state.phase === "speak" && Boolean(state.say) && state.say.line === "urgent";
  const showUrgent = state.phase === "urgent" || urgentSpeaking;
  const lines = getLines(lang);

  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="flex w-full max-w-[430px] flex-col items-center p-6 text-center">
        <p className="text-xl font-semibold text-ink">
          Orlo <span className="ml-2 rounded-pill bg-surface-muted px-2 py-0.5 text-sm text-ink-muted">{lang}</span>
        </p>

        {loadError && (
          <div className="mt-4 w-full">
            <Notice tone="danger">{loadError}</Notice>
          </div>
        )}

        {state.phase === "idle" ? (
          <>
            <div className="mt-6">
              <Caption text={lines.greeting.replace("{parent}", (profile && profile.parentCallName) || "Maa")} lang={lang} />
            </div>
            <div className="mt-4">
              <MicButton micState="idle" onTap={checkin.start} label="Start check-in" micBlocked={Boolean(checkin.micError)} />
            </div>
            <p lang={lang} className="mt-4 text-2xl text-ink-muted">
              {lines.tap_to_talk}
            </p>
            <Link
              to="/parent/history"
              lang={lang}
              className="mt-4 inline-flex min-h-[72px] items-center rounded-button px-6 text-2xl font-semibold text-primary underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {lines.history_link}
            </Link>
            {checkin.micError && (
              <div className="mt-4 w-full">
                <Notice>
                  {checkin.micError === "unsupported"
                    ? "Voice is not supported here. Type your answers instead."
                    : "Microphone not available. Open in Chrome on localhost, or allow the mic. You can type instead."}
                </Notice>
              </div>
            )}
          </>
        ) : (
          <>
            <Caption text={checkin.caption} interim={checkin.interim} lang={lang} />
            {showUrgent ? (
              <div className="mt-2 w-full">
                <UrgentBanner
                  childName={profile && profile.childName}
                  childPhone={profile && profile.childPhone}
                  lines={lines}
                  lang={lang}
                  speaking={urgentSpeaking}
                  onContinue={checkin.continueUrgent}
                />
              </div>
            ) : (
              <>
                {state.phase !== "done" && state.phase !== "save" && state.phase !== "saveError" && (
                  <div className="mt-2">
                    <MicButton
                      micState={micState}
                      micBlocked={Boolean(checkin.micError)}
                      onTap={() => {}}
                      label={micHint(state.phase, state.say)}
                    />
                  </div>
                )}
                <p className="mt-3 min-h-[2rem] text-2xl text-ink-muted">{micHint(state.phase, state.say)}</p>

                {showButtons && (
                  <div className="mt-2 w-full">
                    <YesNoButtons yesLabel="Yes" noLabel="No" onSelect={checkin.tapButton} />
                  </div>
                )}

                {(state.phase === "listen" || state.phase === "listenConfirm") && !checkin.typedMode && (
                  <button
                    type="button"
                    onClick={() => checkin.setTypedMode(true)}
                    className="mt-4 text-xl text-ink-muted underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Type the answer instead (testing)
                  </button>
                )}

                {checkin.typedMode && (state.phase === "listen" || state.phase === "listenConfirm") && (
                  <form
                    className="mt-2 flex w-full gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      checkin.submitTyped(typedText);
                      setTypedText("");
                    }}
                  >
                    <input
                      aria-label="Type your answer"
                      className="min-h-[56px] flex-1 rounded-button border border-border bg-surface px-4 text-xl text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      value={typedText}
                      onChange={(e) => setTypedText(e.target.value)}
                      placeholder="Type here…"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[56px] items-center rounded-button bg-primary px-5 text-xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      OK
                    </button>
                  </form>
                )}

                {state.phase === "saveError" && (
                  <div className="mt-2 w-full">
                    <Notice tone="danger">Could not save: {state.saveError}</Notice>
                    <button
                      type="button"
                      onClick={checkin.retrySave}
                      className="mt-3 inline-flex min-h-[56px] w-full items-center justify-center rounded-button bg-primary px-4 text-xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {state.phase === "done" && (
                  <div className="mt-2 w-full">
                    <MicButton micState="done" onTap={() => {}} label="Check-in done" />
                    <button
                      type="button"
                      onClick={checkin.retry}
                      className="mt-4 text-xl text-ink-muted underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Talk again
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
