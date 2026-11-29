// "What is Orlo" and "How it works" sections of the showcase landing page.

const STEPS = [
  {
    title: "The family sets it up",
    body: "Parent's name, language, check-in time and medicines. Takes two minutes.",
  },
  {
    title: "Maa's phone is linked",
    body: "A 6-digit code, typed once on a big UPI-style pad. No login, ever again.",
  },
  {
    title: "She taps the owl and talks",
    body: "Orlo asks out loud, listens, and confirms anything important like medicines.",
  },
  {
    title: "The family sees what changed",
    body: "A daily summary, plus gentle alerts that explain why: \u201cknee pain, 5 of 7 days\u201d.",
  },
];

export function WhatIsOrlo() {
  return (
    <section
      id="what"
      aria-labelledby="what-title"
      className="grid scroll-mt-6 grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-stretch gap-6"
    >
      <div data-reveal className="flex flex-col gap-4 rounded-[28px] bg-cream p-8 sm:p-10">
        <span className="text-sm font-semibold uppercase tracking-[.12em]">What is Orlo</span>
        <h2 id="what-title" className="m-0 font-display text-[40px] font-semibold leading-[1.1]">
          A two-minute morning talk that keeps families close.
        </h2>
        <p className="m-0 text-lg leading-relaxed">
          Every morning, Orlo asks Maa a few simple questions in her own language: did she take her
          tablet, what did she eat, did she go out. She just talks. Orlo remembers every answer and
          tells her son or daughter what changed, before a small problem becomes a big one.
        </p>
      </div>
      <div className="flex flex-col gap-6">
        <div data-reveal style={{ "--reveal-i": 1 }} className="flex grow flex-col gap-3 rounded-[28px] bg-navy px-8 py-9 text-cream sm:px-10">
          <p className="m-0 font-display text-[28px] font-medium leading-[1.3]">
            &ldquo;Every evening he calls. Every evening she says, I&apos;m fine, don&apos;t worry.&rdquo;
          </p>
          <p className="m-0 text-base leading-normal opacity-85">
            Parents hide small problems so their children won&apos;t worry. A five-minute call
            can&apos;t see the knee pain, the skipped meals or the quiet week.
          </p>
        </div>
        <div data-reveal style={{ "--reveal-i": 2 }} className="flex items-center gap-6 rounded-[28px] bg-cream px-8 py-7 sm:px-10">
          <span className="font-display text-[52px] font-semibold leading-none">~35M</span>
          <p className="m-0 text-base leading-normal">
            elderly parents in India live without a child at home, alone or with only their spouse
            (LASI 2017-18).
          </p>
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="flex scroll-mt-6 flex-col gap-7">
      <h2 id="how-title" data-reveal="heading" className="m-0 font-display text-[40px] font-semibold">
        How it works
      </h2>
      <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-5 p-0">
        {STEPS.map((s, i) => (
          <li key={s.title} data-reveal style={{ "--reveal-i": i + 1 }} className="flex flex-col gap-3 rounded-3xl bg-cream p-7">
            <span
              aria-hidden
              className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-lg font-bold text-cream"
            >
              {i + 1}
            </span>
            <h3 className="m-0 text-[22px] font-semibold">{s.title}</h3>
            <p className="m-0 text-base leading-[1.55]">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
