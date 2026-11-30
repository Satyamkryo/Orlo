import { Mic, CircleCheck, TrendingUp, Phone, ShieldCheck } from "lucide-react";
import Owl from "../Owl.jsx";

// Features grid, the "try it" panel and the footer of the landing page.

const FEATURES = [
  {
    icon: <Mic size={36} strokeWidth={1.8} aria-hidden className="text-navy" />,
    title: "Talks in Maa's language",
    body: "11 languages: English, Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi and Odia. English words mixed in are understood too. Orlo replies in the language you pick for her.",
  },
  {
    icon: <CircleCheck size={36} strokeWidth={1.8} aria-hidden className="text-navy" />,
    title: "Confirms what matters",
    body: "Medicine answers are read back: \u201cYou took it, right?\u201d Say yes, or tap a big tick. Orlo never guesses.",
  },
  {
    icon: <TrendingUp size={36} strokeWidth={1.8} aria-hidden className="text-navy" />,
    title: "Notices what isn't said",
    body: "Pain mentioned more often, shorter replies, skipped meals, a quiet week. Patterns one phone call can't see.",
  },
  {
    icon: <Phone size={36} strokeWidth={1.8} aria-hidden className="text-coral" />,
    title: "Raises the alarm fast",
    body: "If Maa says \u201cI fell\u201d or \u201cchest pain\u201d, an urgent alert appears on the family\u2019s dashboard within seconds, and Maa sees a big button to call her child.",
  },
  {
    icon: <Owl className="h-[50px] w-14" />,
    title: "Nothing to learn",
    body: "One big owl to tap. No reading, no typing, no menus. If she can talk, she can use Orlo.",
  },
  {
    icon: <ShieldCheck size={36} strokeWidth={1.8} aria-hidden className="text-navy" />,
    title: "Honest and safe",
    body: "Maa knows her child gets a daily update. Orlo never gives medical advice: it points to a doctor.",
  },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="flex scroll-mt-6 flex-col gap-7">
      <h2 id="features-title" data-reveal="heading" className="m-0 font-display text-[40px] font-semibold">
        Features
      </h2>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5 p-0">
        {FEATURES.map((f, i) => (
          <li key={f.title} data-reveal style={{ "--reveal-i": (i % 3) + 1 }} className="flex flex-col gap-3 rounded-3xl bg-cream p-7">
            <span className="flex h-[50px] items-center">{f.icon}</span>
            <h3 className="m-0 text-[21px] font-semibold">{f.title}</h3>
            <p className="m-0 text-base leading-[1.55]">{f.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TryIt() {
  return (
    <section
      aria-labelledby="try-title"
      data-reveal
      className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] items-center gap-7 rounded-[28px] bg-cream p-8 sm:p-10"
    >
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-semibold uppercase tracking-[.12em]">Try it in 60 seconds</span>
        <h2 id="try-title" className="m-0 font-display text-[34px] font-semibold leading-[1.15]">
          Best in Chrome, with your mic on.
        </h2>
      </div>
      <ol className="m-0 list-decimal pl-[22px] text-[17px] leading-[1.7]">
        <li>
          Press <strong>Skip to demo</strong> to load 30 days of history.
        </li>
        <li>See the alerts on the family app.</li>
        <li>Tap the owl on Maa&apos;s phone and answer out loud.</li>
        <li>Say &ldquo;I fell&rdquo; to see the urgent call.</li>
      </ol>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer data-reveal className="mb-10 flex flex-wrap items-center justify-between gap-8 rounded-[28px] bg-navy px-8 py-14 text-cream sm:px-11 sm:py-20 xl:-mx-10 xl:px-16 2xl:-mx-24 2xl:px-20">
      <div className="flex items-center gap-3 sm:gap-4">
        <Owl tone="cream" wide={false} label="Orli the owl" className="h-[110px] w-[85px] sm:h-[170px] sm:w-[131px]" />
        <div className="flex flex-col gap-2">
          <span className="font-display text-[88px] font-semibold leading-[.9] tracking-[-0.02em] sm:text-[136px]">
            orlo
          </span>
          <span className="pl-1.5 text-lg font-medium opacity-85 sm:text-xl">it hears what parents don&apos;t say</span>
        </div>
      </div>
      <div className="flex max-w-[340px] flex-col gap-2">
        <span className="text-[13px] font-semibold uppercase tracking-[.12em] text-marigold">
          A voice-first prototype
        </span>
        <span className="text-[15px] leading-normal opacity-90">
          For anyone looking after someone they love from afar. A few minutes of talk each day, one clear update for
          the family.
        </span>
      </div>
    </footer>
  );
}
