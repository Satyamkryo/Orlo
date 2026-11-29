import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { detectMedical, detectUrgent } from "../checkin/understand.js";

// 40 px play/stop button for the saved answer clip.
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
        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-butter"
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      {failed && <span className="text-sm text-ink-muted">Could not play this clip.</span>}
    </div>
  );
}

function Tag({ children }) {
  return <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-xs font-semibold text-ink">{children}</span>;
}

// One exchange: Orlo's question on the left (ink 6%), the answer on the right
// (butter): the original in Noto Sans 16 px with the English line under it in
// 14 px, a play button when there is audio, and tags for urgent or medical.
export default function TurnBubble({ turn, lang }) {
  const english =
    turn.englishTranscript && turn.englishTranscript !== turn.transcript ? turn.englishTranscript : null;
  const urgent = detectUrgent(turn.transcript, english).length > 0;
  const medical = detectMedical(turn.transcript, english);
  return (
    <div className="flex flex-col gap-2">
      <div className="max-w-[88%] self-start rounded-card rounded-bl-md bg-surface-muted px-4 py-3">
        <p className="m-0 text-base leading-6">{turn.prompt}</p>
      </div>
      <div className="max-w-[88%] self-end rounded-card rounded-br-md bg-butter px-4 py-3">
        <p lang={lang} className="m-0 font-sans text-base leading-6">{turn.transcript || "No clear answer."}</p>
        {english && (
          <p lang="en" className="m-0 mt-1 text-sm leading-5 text-ink-muted">
            {english}
          </p>
        )}
        {(urgent || medical) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {urgent && <Tag>Urgent</Tag>}
            {medical && <Tag>Asked a medical question</Tag>}
          </div>
        )}
        {turn.audioUrl && <PlayAnswer src={turn.audioUrl} />}
      </div>
    </div>
  );
}
