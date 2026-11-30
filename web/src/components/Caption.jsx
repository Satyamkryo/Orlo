import useTypedWords from "../checkin/useTypedWords.js";

// Orlo's spoken line: large centred caption (28/38, 600), with what the loved
// one said under it (24 px, interim text in italics). While Orlo speaks, the
// line types out word by word (see useTypedWords); the words still to come stay
// in place but invisible, so the text does not jump around as it grows.
export default function Caption({ text, said, interim, lang, youSaid, reveal = null }) {
  const { visible, hidden } = useTypedWords(text, reveal);
  return (
    <div className="relative z-10 flex w-full flex-col items-center text-center">
      <p aria-live={reveal ? "off" : "polite"} aria-label={text} lang={lang} className="m-0 text-[28px] font-semibold leading-[38px] text-ink">
        {reveal ? (
          <>
            <span>{visible}</span>
            {hidden && (
              <span aria-hidden className="invisible">
                {visible ? " " : ""}
                {hidden}
              </span>
            )}
          </>
        ) : (
          text
        )}
      </p>
      {/* Their words in a soft bubble: live while they talk, then what was heard. */}
      {(interim || said) && (
        <div lang={lang} className="anim-fade mt-4 max-w-full rounded-[24px] bg-primary-soft px-5 py-3">
          {!interim && youSaid && <span className="block text-base font-semibold leading-6 text-ink-muted">{youSaid.replace(/[:：]\s*$/, "")}</span>}
          <span className={`block text-2xl leading-8 text-ink ${interim ? "italic text-ink-muted" : ""}`}>{interim || said}</span>
        </div>
      )}
    </div>
  );
}