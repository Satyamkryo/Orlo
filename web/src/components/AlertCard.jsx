import { AlertTriangle, AlertCircle, Info, Phone } from "lucide-react";
import Card from "./family/Card.jsx";

const BAR = { urgent: "bg-danger", warning: "bg-warning", info: "bg-info" };
const ICON = { urgent: AlertTriangle, warning: AlertCircle, info: Info };
const ICON_COLOR = { urgent: "text-danger", warning: "text-warning", info: "text-info" };

// Used only when the loved one's phone was not given (never a real number).
const PLACEHOLDER_PHONE = "+910000000000";

function evidenceLine(alert) {
  if (alert.type === "missed_checkin") return "No check-in recorded today.";
  if (alert.type === "urgent" || alert.type === "safety") return "From today's check-in.";
  const { count, window } = alert.evidence || {};
  if (typeof count !== "number" || typeof window !== "number") return null;
  return `Based on ${count} of the last ${window} check-ins.`;
}

// Alert card: 4 px bar in the severity colour, icon, title 16, detail 14,
// evidence 13. Urgent and safety alerts add "Call {parent}"; safety also shows
// the Tele-MANAS helpline.
export default function AlertCard({ alert, parentName = "them", parentPhone = "", i = 0 }) {
  const Icon = ICON[alert.severity] || Info;
  const callable = alert.type === "urgent" || alert.type === "safety";
  const phone = String(parentPhone || "").replace(/[\s()-]/g, "") || PLACEHOLDER_PHONE;
  return (
    <Card as="article" i={i} className="flex overflow-hidden text-left">
      <div className={`w-1 shrink-0 ${BAR[alert.severity] || BAR.info}`} aria-hidden />
      <div className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3">
        <Icon size={22} aria-hidden className={`mt-0.5 shrink-0 ${ICON_COLOR[alert.severity] || ""}`} />
        <div className="min-w-0">
          <h3 className="m-0 text-base font-semibold leading-6">{alert.title}</h3>
          <p className="m-0 mt-0.5 text-sm leading-5">{alert.detail}</p>
          <p className="m-0 mt-1 text-[13px] leading-[18px] text-ink-muted">{evidenceLine(alert)}</p>
          {callable && (
            <a
              href={`tel:${phone}`}
              className="mt-3 inline-flex h-11 items-center gap-2 rounded-button bg-danger px-4 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <Phone size={18} aria-hidden /> Call {parentName}
            </a>
          )}
          {alert.type === "safety" && !String(alert.detail || "").includes("14416") && (
            <p className="m-0 mt-2 text-sm font-semibold">Tele-MANAS helpline: 14416 (free, 24×7)</p>
          )}
        </div>
      </div>
    </Card>
  );
}
