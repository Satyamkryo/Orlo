import { useLayoutEffect, useRef, useState } from "react";
import StatusBar from "./StatusBar.jsx";

// iPhone 18 Pro bezel (Apple Design Resources PNG, 1350x2760 @3x) drawn on
// top of a live screen. Logical sizes are the PNG divided by 3: frame
// 450x920, screen opening 402x874 at (24, 23), corner radius ~67, Dynamic
// Island centred 14-50 px below the screen top. The screen is a CSS
// container so in-phone layouts use container units (cqw), never vw/vh.

const BEZEL_SRC = "/frames/iphone-18-pro-black.png";

// Scale the 450x920 frame to fit the box the caller gives it (the box's
// height comes from the page layout, its width from the column).
function useScale(ref, w, h) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const s = Math.min(el.clientHeight / h, el.clientWidth / w, 1);
      setScale(Math.max(0.3, s || 1));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, w, h]);
  return scale;
}

const FRAME_W = 450;
const FRAME_H = 920;
// Screen box bleeds 1 px under the bezel on every side so no gap shows.
const SCREEN = { left: 23, top: 22, width: 404, height: 876, radius: 66 };

export default function PhoneFrame({ label, hint, active, children }) {
  const ref = useRef(null);
  const scale = useScale(ref, FRAME_W, FRAME_H);

  return (
    <figure className="m-0 flex h-full min-h-0 w-full flex-col items-center gap-4">
      <div ref={ref} className="flex min-h-0 w-full flex-1 justify-center">
      <div style={{ width: FRAME_W * scale, height: FRAME_H * scale }}>
        <div
          style={{ width: FRAME_W, height: FRAME_H, transform: `scale(${scale})`, transformOrigin: "top left" }}
          className="relative drop-shadow-2xl"
        >
          <div
            className="phone-screen absolute overflow-hidden bg-bg font-sans text-ink"
            style={{
              left: SCREEN.left,
              top: SCREEN.top,
              width: SCREEN.width,
              height: SCREEN.height,
              borderRadius: SCREEN.radius,
            }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[62px] bg-bg/95 pl-px text-ink"
            >
              <StatusBar className="block" />
            </div>
            <div className="absolute inset-0 overflow-y-auto px-4 pb-8 pt-[66px]">{children}</div>
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-2 left-1/2 z-10 h-[5px] w-36 -translate-x-1/2 rounded-full bg-ink/60"
            />
          </div>
          <img
            src={BEZEL_SRC}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-0 z-30 h-full w-full select-none"
          />
        </div>
      </div>
      </div>
      <figcaption className="flex flex-col items-center gap-2 font-body text-navy">
        <span className="text-lg font-semibold">{label}</span>
        {hint ? (
          <span
            aria-live="polite"
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${active ? "bg-butter" : "bg-cream"}`}
          >
            {hint}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
