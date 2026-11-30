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
import { useStartRoutes } from "./StartRoutes.jsx";
import useScrollReveal from "../lib/useScrollReveal.js";
import useIntroScroll from "../lib/useIntroScroll.js";
import { activeStep, phoneChip, phoneLabel } from "../lib/showcaseSteps.js";
import RoleReporter from "../components/RoleReporter.jsx";

const tabRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 focus-visible:ring-offset-peach";

export default function Showcase() {
  const familyRoutes = useFamilyRoutes(true);
  const parentRoutes = useParentRoutes();
  const startRoutes = useStartRoutes();
  const [appState, setAppState] = useState(null);
  const [hasToday, setHasToday] = useState(false);
  const [session, setSession] = useState(0);
  const [tab, setTab] = useState("family");
  const [leftInit, setLeftInit] = useState(["/welcome"]);
  const [rightInit, setRightInit] = useState(["/welcome"]);
  const [busy, setBusy] = useState(false);
  const [roles, setRoles] = useState({ 1: null, 2: null });
  const setRole1 = useCallback((r) => setRoles((o) => (o[1] === r ? o : { ...o, 1: r })), []);
  const setRole2 = useCallback((r) => setRoles((o) => (o[2] === r ? o : { ...o, 2: r })), []);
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
    setLeftInit(["/welcome"]);
    setRightInit(["/welcome"]);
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
        setLeftInit([s.onboarded ? "/family" : "/welcome"]);
        setRightInit([s.linked ? "/parent" : s.onboarded ? "/parent/link" : "/welcome"]);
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
  const phone = (slot) => ({ label: phoneLabel(roles[slot], slot), ...phoneChip(roles[slot], step) });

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
                {phoneLabel(roles[t === "family" ? 1 : 2], t === "family" ? 1 : 2).replace(/ app$/, "")}
              </button>
            ))}
          </div>

          <div className="flex h-[clamp(560px,calc(100dvh-120px),860px)] w-full justify-center gap-[72px]">
            <div style={{ "--intro-i": 3 }} className={`intro-rise ${tab === "family" ? "flex" : "hidden"} min-w-0 max-w-[460px] flex-1 lg:flex`}>
              <PhoneFrame {...phone(1)}>
                <MemoryRouter key={`left-${session}`} initialEntries={leftInit}>
                  <RoleReporter onRole={setRole1} />
                  <Routes>{startRoutes}{familyRoutes}{parentRoutes}</Routes>
                </MemoryRouter>
              </PhoneFrame>
            </div>
            <div style={{ "--intro-i": 5 }} className={`intro-rise ${tab === "parent" ? "flex" : "hidden"} min-w-0 max-w-[460px] flex-1 lg:flex`}>
              <PhoneFrame {...phone(2)}>
                <MemoryRouter key={`right-${session}`} initialEntries={rightInit}>
                  <RoleReporter onRole={setRole2} />
                  <Routes>{startRoutes}{familyRoutes}{parentRoutes}</Routes>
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
