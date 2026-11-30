import {
  AlertTriangle, Info, Phone, ChevronRight, Pill, Activity, Home, Utensils, MessageCircle, Moon, Heart, Brain, LifeBuoy, ShieldAlert, Clock, Smile, BellRing,
} from "lucide-react";
import Card from "./family/Card.jsx";
import { CHART_FOR_ALERT, chartId } from "./family/Charts.jsx";

// One alert, two looks. Urgent and safety alerts are a card of their own with the
// Call button. Everything else is a row inside the grouped list (AlertList.jsx).
// Both show the same evidence: a dot per check-in, filled where it happened.

// Used only when the loved one's phone was not given (never a real number).
const PLACEHOLDER_PHONE = "+910000000000";

const TYPE_ICON = {
  urgent: AlertTriangle,
  safety: LifeBuoy,
  scam: ShieldAlert,
  missed_checkin: Clock,
  medicine_missed: Pill,
  pain_repeating: Activity,
  not_going_out: Home,
  eating_less: Utensils,
  speaking_less: MessageCircle,
  sleep_energy: Moon,
  loneliness: Heart,
  mood: Smile,
  memory_attention: Brain,
  reminder: BellRing,
};

// The icon sits on a soft tile in the severity colour.
const TONE = {
  urgent: { tile: "bg-danger text-white", dot: "bg-danger" },
  warning: { tile: "bg-warning-soft text-ink", dot: "bg-accent" },
  info: { tile: "bg-info-soft text-info", dot: "bg-info" },
};

export function iconFor(alert) {
  return TYPE_ICON[alert.type] || (alert.severity === "info" ? Info : AlertTriangle);
}

export function toneFor(alert) {
  return TONE[alert.severity] || TONE.info;
}

function evidenceOf(alert) {
  if (alert.type === "missed_checkin") return { text: "No check-in recorded today." };
  if (alert.type === "urgent" || alert.type === "safety") return { text: "From today's check-in." };
  const { count, window } = alert.evidence || {};
  if (typeof count !== "number" || typeof window !== "number" || window <= 0) return null;
  return { count, window, text: `${count} of the last ${window} check-ins` };
}

// A dot for each check-in in the window, filled for the ones where it happened.
// Longer windows fall back to a thin bar so the row stays one line.
export function Evidence({ alert, className = "" }) {
  const ev = evidenceOf(alert);
  if (!ev) return null;
  const tone = toneFor(alert);
  return (
    <p className={`m-0 flex items-center gap-2 text-[13px] leading-[18px] text-ink-muted ${className}`}>
      {ev.window ? (
        ev.window <= 10 ? (
          <span aria-hidden className="flex items-center gap-[3px]">
            {Array.from({ length: ev.window }, (_, n) => (
              <span key={n} className={`block h-2 w-2 rounded-full ${n < ev.count ? tone.dot : "bg-primary/15"}`} />
            ))}
          </span>
        ) : (
          <span aria-hidden className="block h-1.5 w-14 overflow-hidden rounded-pill bg-primary/15">
            <span className={`block h-full rounded-pill ${tone.dot}`} style={{ width: `${Math.min(100, (ev.count / ev.window) * 100)}%` }} />
          </span>
        )
      ) : null}
      <span>{ev.text}</span>
    </p>
  );
}

export function CallButton({ alert, parentName, parentPhone }) {
  if (alert.type !== "urgent" && alert.type !== "safety") return null;
  const phone = String(parentPhone || "").replace(/[\s()-]/g, "") || PLACEHOLDER_PHONE;
  return (
    <>
      <a
        href={`tel:${phone}`}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-button bg-danger px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Phone size={18} aria-hidden /> Call {parentName}
      </a>
      {alert.type === "safety" && !String(alert.detail || "").includes("14416") && (
        <p className="m-0 mt-2 text-sm font-semibold">Tele-MANAS helpline: 14416 (free, 24×7)</p>
      )}
    </>
  );
}

// Scroll the matching 30-day chart into view (in this phone only).
function openChart(e, key) {
  const root = e.currentTarget.closest("main") || document;
  const el = root.querySelector(`#${chartId(key)}`);
  if (!el) return;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

// A row in the grouped list: icon tile, title, detail, evidence, and a link
// to the chart that shows it over 30 days.
export function AlertRow({ alert }) {
  const Icon = iconFor(alert);
  const chart = CHART_FOR_ALERT[alert.type];
  return (
    <li className="anim-fade flex items-start gap-3.5 px-4 py-4">
      <span aria-hidden className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${toneFor(alert).tile}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="m-0 text-base font-semibold leading-6">{alert.title}</h3>
        <p className="m-0 mt-0.5 text-sm leading-5 text-ink/80">{alert.detail}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Evidence alert={alert} />
          {chart && (
            <button
              type="button"
              onClick={(e) => openChart(e, chart)}
              className="-my-2 inline-flex min-h-[40px] items-center gap-0.5 rounded-button px-1 text-[13px] font-semibold text-periwinkle hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              See 30 days <ChevronRight size={15} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

// A stand-alone alert card (urgent and safety, and the day page).
export default function AlertCard({ alert, parentName = "them", parentPhone = "", i = 0 }) {
  const Icon = iconFor(alert);
  const urgent = alert.severity === "urgent";
  return (
    <Card
      as="article"
      i={i}
      className={`flex items-start gap-3.5 p-4 text-left ${urgent ? "!border-danger/40 !bg-danger-soft" : ""}`}
    >
      <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${toneFor(alert).tile}`}>
        <Icon size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="m-0 text-[17px] font-semibold leading-6">{alert.title}</h3>
        <p className="m-0 mt-0.5 text-sm leading-5 text-ink/80">{alert.detail}</p>
        <Evidence alert={alert} className="mt-2" />
        <CallButton alert={alert} parentName={parentName} parentPhone={parentPhone} />
      </div>
    </Card>
  );
}
