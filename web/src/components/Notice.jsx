import { Info } from "lucide-react";

export default function Notice({ tone = "info", size = "small", children }) {
  const tones = {
    info: "bg-info-soft text-ink",
    warning: "bg-warning-soft text-ink",
    danger: "bg-danger-soft text-ink",
    success: "bg-success-soft text-ink",
  };
  return (
    <div className={`flex items-start gap-3 rounded-card border border-border px-4 py-3 text-left ${tones[tone] || tones.info}`}>
      <Info size={size === "large" ? 28 : 20} aria-hidden className="mt-0.5 shrink-0" />
      <div className={size === "large" ? "text-2xl leading-8" : "text-sm leading-5"}>{children}</div>
    </div>
  );
}
