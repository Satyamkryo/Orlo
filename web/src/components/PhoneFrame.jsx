import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Signal, Wifi, BatteryMedium } from "lucide-react";

// Generic phone frame (NOT an iPhone replica): dark bezel, notch, live
// status bar, home indicator. Logical screen 390x844, scaled to fit the
// available height. The screen is a CSS container so in-phone layouts use
// container units (cqw), never vw/vh.

function useScale(ref, w, h) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const parent = el.parentElement;
      if (!parent) return;
      const s = Math.min(parent.clientHeight / h, parent.clientWidth / w, 1);
      setScale(Math.max(0.3, s || 1));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref, w, h]);
  return scale;
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffectNow(setNow);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return <span>{hh}:{mm}</span>;
}

function useEffectNow(setNow) {
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, [setNow]);
}

const FRAME_W = 414;
const FRAME_H = 880;

export default function PhoneFrame({ label, hint, active, children }) {
  const ref = useRef(null);
  const scale = useScale(ref, FRAME_W, FRAME_H);

  return (
    <div className="flex min-h-0 flex-col items-center gap-3" ref={ref}>
      <div style={{ width: FRAME_W * scale, height: FRAME_H * scale }}>
        <div
          style={{ width: FRAME_W, height: FRAME_H, transform: `scale(${scale})`, transformOrigin: "top left" }}
          className="rounded-[48px] bg-ink p-3 shadow-xl"
        >
          <div className="phone-screen relative h-full w-full overflow-hidden rounded-[36px] bg-bg">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-11 items-end justify-between bg-bg/95 px-7 pb-1 text-sm font-semibold text-ink"
            >
              <Clock />
              <span className="flex items-center gap-1.5">
                <Signal size={14} aria-hidden />
                <Wifi size={14} aria-hidden />
                <BatteryMedium size={18} aria-hidden />
              </span>
            </div>
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-2 z-20 h-6 w-28 -translate-x-1/2 rounded-full bg-ink"
            />
            <div className="absolute inset-0 overflow-y-auto px-4 pb-8 pt-12">{children}</div>
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-1.5 left-1/2 z-10 h-1 w-32 -translate-x-1/2 rounded-full bg-ink/60"
            />
          </div>
        </div>
      </div>
      <div className="text-center">
        <p className="text-base font-semibold text-ink">{label}</p>
        <p className={`mt-0.5 text-sm ${active ? "font-semibold text-primary" : "text-ink-muted"}`}>
          {hint}
        </p>
      </div>
    </div>
  );
}
