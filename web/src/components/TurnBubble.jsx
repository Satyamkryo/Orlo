import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";

// Small play/stop control for the saved answer clip.
function PlayAnswer({ src }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => () => {
    if (audioRef.current) audioRef.current.pause();
  }, []);

  function toggle() {
    if (!audioRef.current) {
      const audio = new Audio(src);
      audio.onended = () => setPlaying(false);
      audio.onerror = () => {
        setPlaying(false);
        setFailed(true);
      };
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    if (playing) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
      return;
    }
    setFailed(false);
    audio.play().then(() => setPlaying(true), () => setFailed(true));
  }

  const Icon = playing ? Square : Play;
  return (
    <div className="mt-2 flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Stop answer audio" : "Play answer audio"}
        className="inline-flex h-9 items-center gap-2 rounded-full bg-surface px-3 text-sm text-ink"
      >
        <Icon size={16} aria-hidden="true" />
        {playing ? "Stop" : "Play"}
      </button>
      {failed && <span className="text-sm text-ink-muted">Could not play this clip.</span>}
    </div>
  );
}

export default function TurnBubble({ turn }) {
  const english = turn.englishTranscript && turn.englishTranscript !== turn.transcript
    ? turn.englishTranscript
    : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="max-w-[90%] self-start rounded-card rounded-bl-md bg-surface-muted px-4 py-3">
        <p className="text-base text-ink">{turn.prompt}</p>
      </div>
      <div className="max-w-[90%] self-end rounded-card rounded-br-md bg-primary-soft px-4 py-3">
        <p className="text-base text-ink">{turn.transcript || "No clear answer."}</p>
        {english && (
          <p lang="en" className="mt-1 text-sm text-ink-muted">
            {english}
          </p>
        )}
        {turn.audioUrl && <PlayAnswer src={turn.audioUrl} />}
      </div>
    </div>
  );
}
