// Dashboard alert list helpers (pure, no React).
// The "No check-in yet today" card is redundant: the top TodayCard already says
// it. So the alert list never shows missed_checkin; the demo then stays at
// exactly 5 alerts (4 shown + "Show 1 more") at any time of day.
export const MAX_ALERTS = 4;

export function visibleAlerts(alerts) {
  return (alerts || []).filter((a) => a && a.type !== "missed_checkin");
}

// At most MAX_ALERTS non-urgent alerts show at once, urgent ones always.
// The rest wait behind "Show more".
export function splitAlerts(alerts) {
  let open = MAX_ALERTS;
  const shown = [];
  const more = [];
  for (const a of alerts || []) {
    if (a.severity === "urgent" || open > 0) {
      shown.push(a);
      if (a.severity !== "urgent") open -= 1;
    } else {
      more.push(a);
    }
  }
  return { shown, more };
}
