// Orlo's spoken line: large centred caption + interim recognition text.
export default function Caption({ text, interim, lang }) {
  return (
    <div className="flex min-h-[7rem] flex-col items-center justify-center text-center">
      <p aria-live="polite" lang={lang} className="text-[30px] font-semibold leading-[40px] text-ink">
        {text}
      </p>
      {interim && (
        <p className="mt-2 text-2xl text-ink-muted" aria-label="You said so far">
          {interim}
        </p>
      )}
    </div>
  );
}
