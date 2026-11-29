import { AlertTriangle, AlertCircle, Info } from "lucide-react";

const BAR = {
  urgent: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
};

const ICON = {
  urgent: AlertTriangle,
  warning: AlertCircle,
  info: Info,
};

function evidenceLine(alert) {
  if (alert.type === "missed_checkin") return "No check-in recorded today.";
  if (alert.type === "urgent") return "From today's check-in.";
  const { count, window } = alert.evidence || {};
  if (typeof count !== "number" || typeof window !== "number") return null;
  return `Based on ${count} of the last ${window} check-ins.`;
}

export default function AlertCard({ alert }) {
  const Icon = ICON[alert.severity] || Info;
  return (
    <article className="flex overflow-hidden rounded-card border border-border bg-surface text-left shadow-sm">
      <div className={`w-1 shrink-0 ${BAR[alert.severity] || BAR.info}`} aria-hidden />
      <div className="flex flex-1 items-start gap-3 px-4 py-3">
        <Icon size={22} aria-hidden className="mt-0.5 shrink-0" />
        <div>
          <h3 className="text-base font-semibold text-ink">{alert.title}</h3>
          <p className="mt-0.5 text-base text-ink">{alert.detail}</p>
          <p className="mt-1 text-sm text-ink-muted">{evidenceLine(alert)}</p>
        </div>
      </div>
    </article>
  );
}
