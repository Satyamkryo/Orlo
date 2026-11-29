import Card from "./family/Card.jsx";
import { median } from "../lib/trends.js";
import { moodOf, usualWords, wordsPerAnswer, wordsVsUsual, topEmotions, joinWords } from "../lib/trends.js";

// "How {parent} sounded" (spec 1.18): mood in words, how much they said and how
// quickly they replied compared with their own usual, and a quoted phrase.
// Every line says what it is based on. Never a diagnosis.
function Row({ label, value, basis }) {
  return (
    <li className="flex flex-col gap-0.5 py-2.5">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="text-base font-semibold leading-6">{value}</span>
      <span className="text-[13px] text-ink-muted">{basis}</span>
    </li>
  );
}

function paceLine(checkin, all) {
  // Seconds before they started answering when measured, else the old whole-reply time.
  const key = checkin.features && typeof checkin.features.responseLatency === "number" ? "latency" : "reply";
  const read = (c) => (key === "latency" ? c.features && c.features.responseLatency : c.record && c.record.replySecondsAvg);
  const mine = read(checkin);
  const usual = median(all.map(read).filter((v) => typeof v === "number"));
  if (typeof mine !== "number" || usual === null || usual === 0) return null;
  const ratio = mine / usual;
  const word = ratio > 1.5 ? "took longer to reply than usual" : ratio < 0.67 ? "replied faster than usual" : "replied at the usual pace";
  return { word, mine, usual, latency: key === "latency" };
}

export default function SoundedCard({ checkin, all, name }) {
  const mood = moodOf(checkin);
  const words = wordsPerAnswer(checkin);
  const usual = usualWords(all.filter((c) => c.id !== checkin.id));
  const vs = wordsVsUsual(words, usual);
  const pace = paceLine(checkin, all.filter((c) => c.id !== checkin.id));
  const feelings = topEmotions(checkin);
  // The phrase behind a signal if there is one, else what they said about pain.
  const said = checkin.signals && checkin.signals.quote;
  const pain = checkin.record && checkin.record.pain && checkin.record.pain[0];
  const quote = said ? { words: said.text, about: said.about } : pain && pain.words ? { words: pain.words, about: "pain" } : null;
  return (
    <Card i={3} className="p-4" aria-label={`How ${name} sounded`}>
      <h2 className="m-0 text-lg font-semibold">How {name} sounded</h2>
      <ul className="m-0 mt-1 list-none divide-y divide-border p-0">
        <Row
          label="Mood"
          value={mood ? mood.word : "Unclear"}
          basis={mood ? `Based on the words ${name} used today.` : "Not enough to tell from today's talk."}
        />
        {feelings.length > 0 && (
          <Row
            label="Feelings"
            value={`${joinWords(feelings)[0].toUpperCase()}${joinWords(feelings).slice(1)}`}
            basis={`Picked up from the words ${name} used today.`}
          />
        )}
        <Row
          label="How much was said"
          value={vs ? `${vs[0].toUpperCase()}${vs.slice(1)}` : "Unclear"}
          basis={words !== null && usual !== null ? `About ${Math.round(words)} words per answer today, usual ~${Math.round(usual)}.` : "Needs a few more check-ins to compare."}
        />
        <Row
          label="Pace"
          value={pace ? `${name} ${pace.word}` : "Unclear"}
          basis={pace ? `About ${pace.mine.toFixed(1)} s ${pace.latency ? "before starting to answer" : "to answer"}, usual ~${pace.usual.toFixed(1)} s.` : "No timing for this talk."}
        />
        {quote && (
          <Row label="In their words" value={`"${quote.words}"`} basis={`Quoted from today's talk, about ${quote.about}.`} />
        )}
      </ul>
    </Card>
  );
}
