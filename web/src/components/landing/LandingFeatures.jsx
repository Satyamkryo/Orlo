import { Languages, MessageCircleHeart, BellRing, TrendingUp, Siren, ShieldAlert, CalendarDays, Stethoscope } from "lucide-react";
import Owl from "../Owl.jsx";

// Features grid, the "try it" panel and the footer of the landing page.

const icon = (Icon, tone = "text-navy") => <Icon size={36} strokeWidth={1.8} aria-hidden className={tone} />;

const FEATURES = [
  {
    icon: icon(Languages),
    title: "Talks in their language",
    body: "11 languages: English, Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi and Odia, in a woman\u2019s voice. English words mixed in are understood too.",
  },
  {
    icon: icon(MessageCircleHeart),
    title: "Talks back like a caring companion",
    body: "Orlo reacts to what they say, remembers yesterday (\u201cIs the knee better today?\u201d) and asks something different each day, never the same list.",
  },
  {
    icon: icon(BellRing),
    title: "Reminders for anything",
    body: "Tablets, a walk, water, a call. Orlo says it when it is due and their phone rings even when Orlo is closed. \u201cDone\u201d or \u201clater\u201d, by voice or a tap.",
  },
  {
    icon: icon(TrendingUp),
    title: "Notices what isn't said",
    body: "Pain mentioned more often, shorter and slower replies, skipped meals, feeling lonely. Each compared with their own normal, so one bad day isn\u2019t an alarm.",
  },
  {
    icon: icon(Siren, "text-coral"),
    title: "Rings the family when it matters",
    body: "\u201cI fell\u201d, chest pain, or words of not wanting to live: the family\u2019s phone rings at once, with a big Call button and, when needed, the Tele-MANAS helpline 14416.",
  },
  {
    icon: icon(ShieldAlert, "text-coral"),
    title: "Spots scam calls",
    body: "If they mention a call asking for an OTP or bank details, Orlo tells them not to share it and alerts the family straight away.",
  },
  {
    icon: icon(CalendarDays),
    title: "A daily update and a weekly note",
    body: "Each evening, a short update on the family\u2019s phone: how they sounded, reminders done or missed, anything they asked for. Every Sunday, a plain note on the week.",
  },
  {
    icon: <Owl className="h-[50px] w-14" />,
    title: "Nothing to learn",
    body: "One big owl to tap. No reading, no typing, no menus. If they can talk, they can use Orlo.",
  },
  {
    icon: icon(Stethoscope),
    title: "Never plays doctor",
    body: "Orlo never gives medical advice or names an illness. Health questions go to their doctor, and their family hears they asked. They know their family gets the update.",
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
        <li>See the alerts and the weekly note on the family app.</li>
        <li>Tap the owl on their phone and answer out loud.</li>
        <li>Say &ldquo;I fell&rdquo; or &ldquo;someone asked for my OTP&rdquo; to see the family alerted.</li>
        <li>Add a reminder in Settings for a minute from now and hear Orlo say it.</li>
      </ol>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer data-reveal className="mb-10 flex flex-wrap items-center justify-between gap-8 rounded-[28px] bg-navy px-8 py-14 text-cream sm:px-11 sm:py-20 xl:-mx-10 xl:px-16 2xl:-mx-24 2xl:px-20">
      <div className="flex items-center gap-3 sm:gap-4">
        <Owl tone="cream" wide={false} label="Orlo" className="h-[110px] w-[85px] sm:h-[170px] sm:w-[131px]" />
        <div className="flex flex-col gap-2">
          <span className="font-display text-[88px] font-semibold leading-[.9] tracking-[-0.02em] sm:text-[136px]">
            orlo
          </span>
          <span className="pl-1.5 text-lg font-medium opacity-85 sm:text-xl">It hears what loved ones don&apos;t say.</span>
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
