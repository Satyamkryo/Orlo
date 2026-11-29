import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { focusRing } from "./OnbScreen.jsx";

// Bottom sheet. Inside the showcase it is portalled into the phone screen
// (`.phone-screen`), so it covers exactly the phone and never leaves the bezel;
// elsewhere it covers the window. Escape and the backdrop close it.
export default function BottomSheet({ title, onClose, children, footer }) {
  const anchor = useRef(null);
  const sheet = useRef(null);
  const [target, setTarget] = useState(null);

  useLayoutEffect(() => {
    setTarget((anchor.current && anchor.current.closest(".phone-screen")) || document.body);
  }, []);

  useEffect(() => {
    if (target && sheet.current) sheet.current.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  const inPhone = target && target !== document.body;
  const node = (
    <div className={`${inPhone ? "absolute" : "fixed"} inset-0 z-20 flex items-end font-body text-ink anim-fade`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-primary/40" tabIndex={-1} />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="anim-sheet relative mx-auto flex max-h-[88%] w-full max-w-[460px] flex-col rounded-t-[28px] bg-bg shadow-card focus:outline-none"
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <h2 className="m-0 text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-primary-soft ${focusRing}`}>
            <X size={22} aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-3">{children}</div>
        {footer && <div className="px-5 pb-6 pt-2">{footer}</div>}
      </div>
    </div>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {target ? createPortal(node, target) : null}
    </>
  );
}
