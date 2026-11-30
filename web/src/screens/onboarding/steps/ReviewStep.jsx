import { Pencil } from "lucide-react";
import { RELATIONSHIPS, SITUATIONS } from "../../../lib/profileOptions.js";
import { languageName } from "../../../lib/languages.js";
import { timeLabel } from "../../../lib/reminders.js";
import { focusRing } from "../../../components/onb/OnbScreen.jsx";

function labelOf(list, id) {
  const found = list.find(([key]) => key === id);
  return found ? found[1] : "";
}

// Review card: what Orlo knows, with Edit on every row.
export default function ReviewStep({ form, reminders, onEdit }) {
  const lang = languageName(form.language);
  const rows = [
    ["name", "Your name", form.childName],
    ["loved", "Their name", form.parentName],
    ["loved", "Their phone", form.parentPhone && form.parentPhone.trim() ? form.parentPhone.trim() : "Not set"],
    ["call", "Called", form.parentCallName],
    ["relationship", "Relationship", labelOf(RELATIONSHIPS, form.relationship) || "Not set"],
    [
      "situations",
      "Going through",
      (form.situations || []).map((s) => labelOf(SITUATIONS, s)).join(", ") || "Nothing selected",
    ],
    ["language", "Language", `${lang.native} (${lang.english})`],
    ["time", "Check-in time", timeLabel(form.checkinTime)],
    [
      "reminders",
      "Reminders",
      reminders.length === 0 ? "None yet" : reminders.map((r) => r.label).join(", "),
    ],
  ];
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-card border border-border bg-surface p-0 shadow-sm">
      {rows.map(([id, label, value]) => (
        <li key={label} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm text-ink-muted">{label}</p>
            <p className="m-0 truncate text-base font-semibold" lang={id === "language" ? form.language : undefined}>
              {value}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEdit(id)}
            aria-label={`Edit ${label}`}
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-button px-3 text-sm font-semibold underline ${focusRing}`}
          >
            <Pencil size={16} aria-hidden /> Edit
          </button>
        </li>
      ))}
    </ul>
  );
}
