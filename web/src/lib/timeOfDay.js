// Time of day in India (spec 2.23): which greeting fits right now. Pure.
// Same rules as server/src/lib/timeOfDay.js (the server can't import web code).
//   morning   05:00-11:59
//   afternoon 12:00-16:59
//   evening   17:00-04:59 (late night still gets "good evening", never "good morning")

export function istHour(now = new Date()) {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now);
  return Number(h);
}

export function partOfDay(now = new Date()) {
  const h = istHour(now);
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  return "evening";
}

// The backup greeting line id for now: "greeting" (morning), "greeting_afternoon", "greeting_evening".
export function greetingLineId(now = new Date()) {
  const part = partOfDay(now);
  return part === "morning" ? "greeting" : `greeting_${part}`;
}
