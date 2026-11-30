import { useEffect, useRef, useState } from "react";
import { Check, HelpCircle, Play, Square, X } from "lucide-react";
import { getBrowserProvider } from "../speech/index.js";
import { buzz } from "../lib/haptics.js";

function medStatus(checkin, lines) {
  const meds = (checkin.record && checkin.record.medicines) || [];
  if (meds.some((m) => m.taken === "no")) return { Icon: X, cls: "text-ink", label: lines.history_missed };
  if (meds.some((m) => m.taken === "unclear")) return { Icon: HelpCircle, cls: "text-ink", label: lines.history_unclear };
  if (meds.length > 0) return { Icon: Check, cls: "text-success", label: lines.history_taken };
  return null;
}

function playClip(url, audioRef) {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = resolve;
    audio.onerror = resolve;
    audio.play().catch(resolve);
  });
}

// One past day: the day in the loved one's language on the left, a 72 px play
// button on the right. Playing replays the day: each saved answer audio in
// order with its caption; "(demo, no recording)" when a turn has no recording.
// The playing card expands to show every question and answer (text >= 24 px)
// and gets a mustard bar and a small waveform.
export default function HistoryCard({ checkin, dayLabel, lines, lang, playing, currentTurn, onPlay, onStop }) {
  const status = medStatus(checkin, lines);
  const demo = Boolean(checkin.isDemo);
  const turns = Array.isArray(checkin.turns) ? checkin.turns : [];
  return (
    <li
      lang={lang}
      className={`relative flex min-h-[96px] flex-col gap-3 overflow-hidden rounded-card border bg-surface px-3 py-3 pl-5 shadow-sm ${
        playing ? "border-accent" : "border-border"
      }`}
    >
      {playing && <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-accent" />}
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[26px] font-semibold leading-8">{dayLabel}</p>
          {demo && !playing ? (
            <p className="m-0 text-2xl leading-8 text-ink-muted">{lines.ui_demo_day}</p>
          ) : (
            status && (
              <p className={`m-0 flex items-center gap-2 text-2xl leading-8 ${status.cls}`}>
                <status.Icon size={24} aria-hidden /> {status.label}
              </p>
            )
          )}
          {playing && (
            <span aria-hidden className="mt-1 flex h-5 items-end gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="wave-bar w-1.5 rounded-full bg-accent" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            buzz();
            if (playing) onStop();
            else onPlay(checkin);
          }}
          aria-label={`${lines.ui_play_day}: ${dayLabel}`}
          className="inline-flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-primary text-white transition-transform active:scale-[0.95] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          {playing ? <Square size={26} aria-hidden /> : <Play size={28} aria-hidden />}
        </button>
      </div>
      {playing && (
        <ol className="m-0 flex list-none flex-col gap-3 p-0" aria-label={`${lines.ui_play_day}: ${dayLabel}`}>
          {turns.length === 0 && (
            <li className="m-0 rounded-button bg-primary-soft p-3 text-2xl leading-8">{lines.history_empty}</li>
          )}
          {turns.map((t, n) => {
            const active = currentTurn === n;
            return (
              <li
                key={n}
                className={`m-0 flex flex-col gap-1 rounded-button p-3 text-2xl leading-8 ${
                  active ? "bg-butter text-ink" : "bg-primary-soft text-ink"
                }`}
                aria-current={active ? "true" : undefined}
              >
                {t.prompt && <p className="m-0 text-2xl font-semibold leading-8">{t.prompt}</p>}
                {(t.transcript || t.englishTranscript) && (
                  <p className="m-0 text-2xl leading-8">{t.transcript || t.englishTranscript}</p>
                )}
                {!t.audioUrl && <p className="m-0 text-2xl leading-8 text-ink-muted">{lines.ui_demo_day}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </li>
  );
}

// Plays one check-in; returns { play, stop, playingId, currentTurn }.
// Each turn: Orlo's prompt (caption), then the saved answer audio; when a turn
// has no recording, its caption shows "(demo, no recording)" and the transcript
// is spoken so the day is still audible.
export function useDayPlayer() {
  const [playingId, setPlayingId] = useState(null);
  const [currentTurn, setCurrentTurn] = useState(null);
  const run = useRef(0);
  const audioRef = useRef(null);

  function stop() {
    run.current += 1;
    if (audioRef.current) audioRef.current.pause();
    try {
      window.speechSynthesis.cancel();
    } catch {
      // No speech synthesis.
    }
    setPlayingId(null);
    setCurrentTurn(null);
  }

  async function play(checkin) {
    stop();
    const mine = run.current;
    setPlayingId(checkin.id);
    const provider = getBrowserProvider();
    const turns = Array.isArray(checkin.turns) ? checkin.turns : [];
    for (let n = 0; n < turns.length; n += 1) {
      if (run.current !== mine) return;
      setCurrentTurn(n);
      const turn = turns[n];
      if (turn.prompt) await provider.speak(turn.prompt, { lang: checkin.language || "en-IN" }).catch(() => {});
      if (run.current !== mine) return;
      if (turn.audioUrl) {
        await playClip(turn.audioUrl, audioRef);
      } else if (turn.transcript || turn.englishTranscript) {
        await provider.speak(turn.transcript || turn.englishTranscript, { lang: checkin.language || "en-IN" }).catch(() => {});
      }
    }
    if (run.current === mine) {
      setPlayingId(null);
      setCurrentTurn(null);
    }
  }

  useEffect(() => () => stop(), []);
  return { play, stop, playingId, currentTurn };
}
