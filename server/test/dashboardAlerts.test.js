import { describe, it, expect } from "vitest";
import { buildSeedDb } from "../src/lib/seed.js";
import { buildSummaryView } from "../src/lib/patterns.js";
import { visibleAlerts, splitAlerts, MAX_ALERTS } from "../../web/src/lib/alerts.js";
import { checkinTimePassed } from "../../web/src/lib/trends.js";

describe("dashboard alert list (no missed_checkin card)", () => {
  it("filters the no-check-in alert; the top card already says it", () => {
    const alerts = [
      { id: "missed_checkin", type: "missed_checkin", severity: "warning" },
      { id: "pain_repeating", type: "pain_repeating", severity: "warning" },
    ];
    expect(visibleAlerts(alerts).map((a) => a.type)).toEqual(["pain_repeating"]);
    expect(visibleAlerts(null)).toEqual([]);
  });

  it("shows at most 4 non-urgent alerts; urgent ones always show", () => {
    const alerts = [
      { id: "urgent", type: "urgent", severity: "urgent" },
      ...["a", "b", "c", "d", "e"].map((id) => ({ id, type: id, severity: "warning" })),
    ];
    const { shown, more } = splitAlerts(visibleAlerts(alerts));
    expect(shown[0].type).toBe("urgent");
    expect(shown.filter((a) => a.severity !== "urgent")).toHaveLength(MAX_ALERTS);
    expect(more).toHaveLength(1);
  });

  it("demo shows exactly Show 1 more in the morning and the evening", () => {
    for (const time of ["2026-11-28T09:00:00+05:30", "2026-11-28T18:00:00+05:30"]) {
      const now = new Date(time);
      const db = buildSeedDb(now);
      const view = buildSummaryView({ profile: db.profile, checkins: db.checkins, now });
      const visible = visibleAlerts(view.alerts);
      expect(visible.map((a) => a.type)).toEqual([
        "loneliness",
        "speaking_less",
        "pain_repeating",
        "not_going_out",
        "eating_less",
      ]);
      const { shown, more } = splitAlerts(visible);
      expect(shown).toHaveLength(4);
      expect(more).toHaveLength(1);
    }
  });
});

describe("today top card wording", () => {
  it("is 'will talk' before the check-in time and 'hasn't talked yet' after", () => {
    expect(checkinTimePassed("08:00", new Date("2026-11-28T07:30:00+05:30"))).toBe(false);
    expect(checkinTimePassed("08:00", new Date("2026-11-28T08:30:00+05:30"))).toBe(true);
  });
});
