import { useEffect } from "react";

// Drives a CSS variable `--level` (0 to 1, smoothed) on the element in `ref`
// from the microphone level while `active`. Uses an AnalyserNode on its own
// getUserMedia stream (never touches recognition). Only the variable changes
// per frame; the ring uses it in a transform. Does nothing under
// prefers-reduced-motion or when the mic is unavailable.
export function useMicLevel(active, ref) {
  useEffect(() => {
    if (!active) return undefined;
    if (typeof window === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let cancelled = false;
    let raf = 0;
    let stream = null;
    let ctx = null;
    let smooth = 0;

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const x = (buf[i] - 128) / 128;
            sum += x * x;
          }
          const rms = Math.sqrt(sum / buf.length);
          smooth = smooth * 0.8 + Math.min(1, rms * 5) * 0.2;
          if (ref.current) ref.current.style.setProperty("--level", smooth.toFixed(3));
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        // No mic level: the ring just stays calm.
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (ctx) ctx.close().catch(() => {});
      if (ref.current) ref.current.style.setProperty("--level", "0");
    };
  }, [active, ref]);
}
