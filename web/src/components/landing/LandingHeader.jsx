import Owl from "../Owl.jsx";

// Glide to a section instead of jumping. Sections keep their scroll-mt gap, so
// scrollIntoView lands them the same distance from the top as a plain anchor.
// Modified clicks (new tab) and reduced-motion visitors keep the normal jump.
function glideTo(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const id = e.currentTarget.getAttribute("href").slice(1);
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  window.history.replaceState(null, "", `#${id}`);
}

const NAV = [
  { href: "#what", label: "What is Orlo" },
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
];

const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 focus-visible:ring-offset-peach";

export default function LandingHeader({ busy, onStartFresh, onSkipDemo }) {
  return (
    <header className="relative flex flex-wrap items-center justify-between gap-5 px-5 pt-7 sm:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr]">
      <a
        href="#top"
        onClick={glideTo}
        style={{ "--intro-i": 0 }}
        className={`intro-down -ml-2 flex items-center justify-self-start gap-1.5 rounded-button text-navy no-underline ${focusRing}`}
      >
        <Owl wide={false} label="Orlo" className="h-[66px] w-[52px] sm:h-[90px] sm:w-[70px]" />
        <span className="font-display text-5xl font-semibold leading-none tracking-[-0.02em] sm:text-[68px]">
          orlo
        </span>
      </a>
      <nav aria-label="Sections" style={{ "--intro-i": 1 }} className="intro-down flex flex-wrap gap-7 text-base font-medium lg:relative lg:-top-4">
        {NAV.map((n) => (
          <a key={n.href} href={n.href} onClick={glideTo} className={`rounded text-navy no-underline hover:text-periwinkle ${focusRing}`}>
            {n.label}
          </a>
        ))}
      </nav>
      <div style={{ "--intro-i": 2 }} className="intro-down flex flex-wrap gap-3 justify-self-end">
        <button
          type="button"
          onClick={onStartFresh}
          disabled={busy}
          className={`h-12 rounded-[14px] bg-navy px-[22px] text-[15px] font-semibold text-cream hover:bg-navy/90 disabled:opacity-60 ${focusRing}`}
        >
          Start from onboarding
        </button>
        <button
          type="button"
          onClick={onSkipDemo}
          disabled={busy}
          className={`h-12 rounded-[14px] border-2 border-navy bg-transparent px-[22px] text-[15px] font-semibold text-navy hover:bg-navy/5 disabled:opacity-60 ${focusRing}`}
        >
          Skip to demo
        </button>
      </div>
    </header>
  );
}
