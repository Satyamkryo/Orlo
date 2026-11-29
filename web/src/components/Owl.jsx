// Orli the owl, Orlo's mascot. "navy" is the default on light backgrounds;
// "cream" is the inverted version for the dark footer. Colours come from the
// Tailwind tokens via fill-* classes so there are no raw hex values here.
const TONES = {
  navy: {
    body: "fill-navy",
    patch: "fill-periwinkle opacity-55",
    belly: "fill-periwinkle opacity-55",
    stitch: "stroke-cream",
    eye: "fill-cream",
  },
  cream: {
    body: "fill-cream",
    patch: "fill-peach",
    belly: "fill-peach",
    stitch: "stroke-navy",
    eye: "fill-white",
  },
};

export default function Owl({ tone = "navy", label, className = "", wide = true }) {
  const t = TONES[tone] || TONES.navy;
  // `wide` adds side padding to the viewBox so the owl sits centred in a
  // square-ish box; the header logo uses the tight crop.
  const viewBox = wide ? "-10 0 140 124" : "20 6 80 104";
  return (
    <svg
      viewBox={viewBox}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d="M28 40 Q24 18 27 12 Q38 20 48 30 Z" className={t.body} />
      <path d="M92 40 Q96 18 93 12 Q82 20 72 30 Z" className={t.body} />
      <ellipse cx="60" cy="66" rx="40" ry="40" className={t.body} />
      <ellipse cx="42" cy="42" rx="14" ry="8" className={t.patch} transform="rotate(-30 42 42)" />
      <ellipse cx="60" cy="90" rx="21" ry="13" className={t.belly} />
      <path
        d="M52 86 l3 3 l3 -3 M62 86 l3 3 l3 -3 M57 93 l3 3 l3 -3"
        className={`${t.stitch} opacity-80`}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="60" r="15" className={t.eye} />
      <circle cx="75" cy="60" r="15" className={t.eye} />
      <circle cx="46" cy="61" r="7" className="fill-navy" />
      <circle cx="74" cy="61" r="7" className="fill-navy" />
      <circle cx="48.5" cy="58.5" r="2.4" className="fill-white" />
      <circle cx="76.5" cy="58.5" r="2.4" className="fill-white" />
      <ellipse cx="31" cy="74" rx="5" ry="3" className="fill-marigold opacity-85" />
      <ellipse cx="89" cy="74" rx="5" ry="3" className="fill-marigold opacity-85" />
      <path d="M54 71 Q60 68 66 71 L60 80 Z" className="fill-marigold" />
      <ellipse cx="50" cy="106" rx="6" ry="3" className="fill-marigold" />
      <ellipse cx="70" cy="106" rx="6" ry="3" className="fill-marigold" />
    </svg>
  );
}
