// "What is Orlo" and "How it works" sections of the showcase landing page.

const STEPS = [
  {
    title: "The family sets it up",
    body: "What Orlo calls them, their language, what they are going through, and reminders for anything: tablets, a walk, water. Two minutes.",
  },
  {
    title: "Their phone is linked",
    body: "A 6-digit code, typed once on a big keypad. No login, ever again.",
  },
  {
    title: "They tap Orli and talk",
    body: "Orli asks about today\u2019s reminders and how they are, listens, and replies like a caring companion. A different chat every day.",
  },
  {
    title: "The family hears what changed",
    body: "Their phone rings when it matters, plus a daily update, a weekly note and gentle alerts that explain why: \u201cknee pain, 5 of 7 days\u201d.",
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
          A two-minute daily talk that keeps families close.
        </h2>
        <p className="m-0 text-lg leading-relaxed">
          For someone going through old age, an illness or a long recovery. Every day, Orli the owl talks with
          them in their own language: did they take their tablet, how did they sleep, how is the knee since
          yesterday. They just talk. Orlo remembers every answer and tells their family what changed, before a
          small problem becomes a big one.
        </p>
      </div>
      <div className="flex flex-col gap-6">
        <div data-reveal style={{ "--reveal-i": 1 }} className="flex grow flex-col gap-3 rounded-[28px] bg-navy px-8 py-9 text-cream sm:px-10">
          <p className="m-0 font-display text-[28px] font-medium leading-[1.3]">
            &ldquo;Every evening they call. Every evening comes the same answer: I&apos;m fine, don&apos;t worry.&rdquo;
          </p>
          <p className="m-0 text-base leading-normal opacity-85">
            People hide small problems so their family won&apos;t worry. A five-minute call
            can&apos;t see the knee pain, the skipped meals or the quiet week.
          </p>
        </div>
        <div data-reveal style={{ "--reveal-i": 2 }} className="flex items-center gap-6 rounded-[28px] bg-cream px-8 py-7 sm:px-10">
          <span className="font-display text-[52px] font-semibold leading-none">~35M</span>
          <p className="m-0 text-base leading-normal">
            older people in India live alone or only with their spouse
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
