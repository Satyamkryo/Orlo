import { useCallback, useEffect, useState } from "react";
import { MemoryRouter, Routes } from "react-router-dom";
import { demoLoad, demoReset, getState, getSummary } from "../api.js";
import { on, emit, EVENTS } from "../lib/events.js";
import PhoneFrame from "../components/PhoneFrame.jsx";
import { useFamilyRoutes } from "./FamilyRoutes.jsx";
import { useParentRoutes } from "./ParentRoutes.jsx";

const STEPS = [
  { id: 1, side: "left", text: "Set up as the family member" },
  { id: 2, side: "right", text: "Enter the code on the parent's phone" },
  { id: 3, side: "right", text: "Tap the mic and talk" },
  { id: 4, side: "left", text: "See the update and alerts" },
];

function activeStep(appState, hasToday) {
  if (!appState || !appState.onboarded) return 1;
  if (!appState.linked) return 2;
  if (!hasToday) return 3;
  return 4;
}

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
  const hintFor = (side, id) => {
    const s = STEPS.find((x) => x.id === id);
    if (!s || s.side !== side) return "";
    return `Step ${s.id}: ${s.text}`;
  };

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="mx-auto w-full max-w-6xl px-4 pb-2 pt-4 text-center">
        <h1 className="text-2xl font-bold text-ink">Orlo</h1>
        <p className="text-base text-ink-muted">It hears what parents don&apos;t say.</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={startFresh}
            disabled={busy}
            className="inline-flex min-h-[44px] items-center rounded-button border border-border bg-surface px-4 font-semibold text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Start from onboarding
          </button>
          <button
            type="button"
            onClick={skipDemo}
            disabled={busy}
            className="inline-flex min-h-[44px] items-center rounded-button bg-primary px-4 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Skip to demo (30 days of data)
          </button>
        </div>
        <div className="mx-auto mt-3 flex max-w-md gap-2 lg:hidden" role="tablist" aria-label="Choose phone">
          {(["family", "parent"]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-button px-4 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                tab === t ? "bg-primary text-white" : "border border-border bg-surface text-ink"
              }`}
            >
              {t === "family" ? "Family" : "Parent"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 min-h-0 grid-cols-1 gap-4 px-4 pb-4 lg:grid-cols-2">
        <div className={`${tab === "family" ? "flex" : "hidden"} min-h-0 justify-center lg:flex`}>
          <PhoneFrame
            label="Family app"
            hint={hintFor("left", step)}
            active={STEPS.find((s) => s.id === step)?.side === "left"}
          >
            <MemoryRouter key={`left-${session}`} initialEntries={leftInit}>
              <Routes>{familyRoutes}</Routes>
            </MemoryRouter>
          </PhoneFrame>
        </div>
        <div className={`${tab === "parent" ? "flex" : "hidden"} min-h-0 justify-center lg:flex`}>
          <PhoneFrame
            label="Parent app"
            hint={hintFor("right", step)}
            active={STEPS.find((s) => s.id === step)?.side === "right"}
          >
            <MemoryRouter key={`right-${session}`} initialEntries={rightInit}>
              <Routes>{parentRoutes}</Routes>
            </MemoryRouter>
          </PhoneFrame>
        </div>
      </main>
    </div>
  );
}
