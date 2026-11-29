// Orlo's spoken line: large centred caption (28/38, 600), with what the loved
// one said under it (24 px, interim text in italics).
export default function Caption({ text, said, interim, lang, youSaid }) {
  return (
    <div className="flex w-full flex-col items-center text-center">
      <p aria-live="polite" lang={lang} className="m-0 text-[28px] font-semibold leading-[38px] text-ink">
        {text}
      </p>
      {(interim || said) && (
        <p lang={lang} className={`m-0 mt-3 text-2xl leading-8 text-ink-muted ${interim ? "italic" : ""}`}>
          {interim ? interim : `${youSaid || ""} ${said}`.trim()}
        </p>
      )}
    </div>
  );
}
