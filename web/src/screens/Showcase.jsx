import { useCallback, useEffect, useRef, useState } from "react";
import { MemoryRouter, Routes } from "react-router-dom";
import { demoLoad, demoReset, getState, getSummary } from "../api.js";
import { on, emit, EVENTS } from "../lib/events.js";
import PhoneFrame from "../components/PhoneFrame.jsx";
import LandingHeader from "../components/landing/LandingHeader.jsx";
import { WhatIsOrlo, HowItWorks } from "../components/landing/LandingStory.jsx";
import { Features, TryIt, LandingFooter } from "../components/landing/LandingFeatures.jsx";
import { useFamilyRoutes } from "./FamilyRoutes.jsx";
import { useParentRoutes } from "./ParentRoutes.jsx";
import useScrollReveal from "../lib/useScrollReveal.js";
import useIntroScroll from "../lib/useIntroScroll.js";

const STEPS = [
  { id: 1, side: "left", text: "Set up as the family member" },
  { id: 2, side: "right", text: "Enter the code, then talk" },
  { id: 3, side: "right", text: "Tap the mic and talk" },
  { id: 4, side: "left", text: "See the update and alerts" },
];

function activeStep(appState, hasToday) {
  if (!appState || !appState.onboarded) return 1;
  if (!appState.linked) return 2;
  if (!hasToday) return 3;
  return 4;
}

// Each phone shows the step that belongs to it: the family phone shows
// step 1 until set up, then step 4; the parent phone shows 2, then 3.
function sideStep(side, step) {
  const own = STEPS.filter((s) => s.side === side);
  return own.find((s) => s.id >= step) || own[own.length - 1];
}

const tabRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 focus-visible:ring-offset-peach";

export default function Showcase() {
  const familyRoutes = useFamilyRoutes(true);
  const parentRoutes = useParentRoutes();
  const [appState, setAppState] = useState(null);
  const [hasToday, setHasToday] = useState(false);
  const [session, setSession] = useState(0);
  const [tab, setTab] = useState("family");
  const [leftInit, setLeftInit] = useState(["/family/welcome"]);
  const [rightInit, setRightInit] = useState(["/parent/link"]);
  const [busy, setBusy] = useState(false);
  const pageRef = useRef(null);
  useScrollReveal(pageRef);
  const phonesRef = useRef(null);
  useIntroScroll(phonesRef);

  const refresh = useCallback(async () => {
    try {
      const [s, summary] = await Promise.all([getState(), getSummary()]);
      setAppState(s);
      setHasToday(Boolean(summary.today && summary.today.checkin));
    } catch {
      // Backend warming up; keep old state.
    }
  }, []);

  // After a reset (here or from Family Settings) both phones start over.
  const restartPhones = useCallback(() => {
    setLeftInit(["/family/welcome"]);
    setRightInit(["/parent/link"]);
    setSession((s) => s + 1);
    setHasToday(false);
    refresh();
  }, [refresh]);

  // First paint: mount the phones on the right first screens.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, summary] = await Promise.all([getState(), getSummary()]);
        if (cancelled) return;
        setAppState(s);
        setHasToday(Boolean(summary.today && summary.today.checkin));
        setLeftInit([s.onboarded ? "/family" : "/family/welcome"]);
        setRightInit([s.linked ? "/parent" : "/parent/link"]);
        // MemoryRouter reads initialEntries once, so remount on the real start page.
        setSession((n) => n + 1);
      } catch {
        if (!cancelled) setAppState({ onboarded: false, linked: false, demo: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(refresh, 4000);
    const offs = [
      on(EVENTS.CHECKIN_SAVED, refresh),
      on(EVENTS.LINKED, refresh),
      on(EVENTS.PROFILE_UPDATED, refresh),
      on(EVENTS.RESET, restartPhones),
    ];
    return () => {
      clearInterval(timer);
      offs.forEach((off) => off());
    };
  }, [refresh, restartPhones]);

  async function startFresh() {
    setBusy(true);
    try {
      await demoReset();
      emit(EVENTS.RESET);
    } finally {
      setBusy(false);
    }
  }

  async function skipDemo() {
    setBusy(true);
    try {
      await demoLoad();
      setLeftInit(["/family"]);
      setRightInit(["/parent"]);
      setSession((s) => s + 1);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const step = activeStep(appState, hasToday);
  const phone = (side) => {
    const s = sideStep(side, step);
    return { hint: `Step ${s.id} \u00b7 ${s.text}`, active: s.id === step };
  };

  return (
    <div ref={pageRef} className="relative min-h-full overflow-hidden bg-peach font-body text-navy">
      <LandingHeader busy={busy} onStartFresh={startFresh} onSkipDemo={skipDemo} />
      <div className="relative mx-auto flex max-w-[1240px] flex-col gap-24 px-5 pt-8 sm:px-8">
        <section id="top" ref={phonesRef} aria-label="Try Orlo live" className="flex scroll-mt-6 flex-col items-center gap-6">
          <div style={{ "--intro-i": 3 }} className="intro-down flex w-full max-w-md gap-2 lg:hidden" role="tablist" aria-label="Choose phone">
            {["family", "parent"].map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[14px] px-4 font-semibold ${tabRing} ${
                  tab === t ? "bg-navy text-cream" : "border-2 border-navy text-navy"
                }`}
              >
                {t === "family" ? "Family" : "Loved one"}
              </button>
            ))}
          </div>

          <div className="flex h-[clamp(560px,calc(100dvh-120px),860px)] w-full justify-center gap-[72px]">
            <div style={{ "--intro-i": 3 }} className={`intro-rise ${tab === "family" ? "flex" : "hidden"} min-w-0 max-w-[460px] flex-1 lg:flex`}>
              <PhoneFrame label="Family app" {...phone("left")}>
                <MemoryRouter key={`left-${session}`} initialEntries={leftInit}>
                  <Routes>{familyRoutes}</Routes>
                </MemoryRouter>
              </PhoneFrame>
            </div>
            <div style={{ "--intro-i": 5 }} className={`intro-rise ${tab === "parent" ? "flex" : "hidden"} min-w-0 max-w-[460px] flex-1 lg:flex`}>
              <PhoneFrame label="Loved one's app" {...phone("right")}>
                <MemoryRouter key={`right-${session}`} initialEntries={rightInit}>
                  <Routes>{parentRoutes}</Routes>
                </MemoryRouter>
              </PhoneFrame>
            </div>
          </div>
        </section>

        <WhatIsOrlo />
        <HowItWorks />
        <Features />
        <TryIt />
        <LandingFooter />
      </div>
    </div>
  );
}
