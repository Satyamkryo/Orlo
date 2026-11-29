// A person's own normal (spec 1.15, Baselines). Pure functions.
//
// Each numeric signal keeps a median and a spread (MAD, the median absolute
// deviation) over the person's earlier check-ins. A value is "off" when it is
// more than 2 spreads from their median in the worrying direction, or crosses
// a fixed floor. Everything is compared with their own normal, never with a
// population average.

export const BASELINE_WINDOW = 21;
export const MIN_BASELINE_POINTS = 4;
export const SPREADS = 2;

const finite = (v) => typeof v === "number" && Number.isFinite(v);

export function median(values) {
  const v = values.filter(finite).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// Median absolute deviation, scaled by 1.4826 so it reads like a standard deviation.
export function mad(values) {
  const m = median(values);
  if (m === null) return null;
  return 1.4826 * median(values.filter(finite).map((v) => Math.abs(v - m)));
}

// Baseline of the values (oldest first): the last `window` numbers, or null
// when there are fewer than `min` of them to learn from.
// minSpread keeps a very steady person from flagging tiny changes:
// a fixed number, or { rel } for a share of the median.
export function baselineOf(values, { window = BASELINE_WINDOW, min = MIN_BASELINE_POINTS, minSpread = 0 } = {}) {
  const v = values.filter(finite).slice(-window);
  if (v.length < min) return null;
  const m = median(v);
  const floor = typeof minSpread === "object" ? Math.abs(m) * (minSpread.rel || 0) + (minSpread.abs || 0) : minSpread;
  return { median: m, spread: Math.max(mad(v), floor), n: v.length };
}

// direction: "low" means a worrying value is a low one, "high" a high one.
// floor: a fixed value past which it is off whatever the baseline says
// (a floor is a lower limit for "low", an upper limit for "high").
export function isOff(value, baseline, { direction = "low", floor = null } = {}) {
  if (!finite(value)) return false;
  if (floor !== null && (direction === "low" ? value <= floor : value >= floor)) return true;
  if (!baseline) return false;
  return direction === "low"
    ? value < baseline.median - SPREADS * baseline.spread
    : value > baseline.median + SPREADS * baseline.spread;
}

// True when the numbers move steadily the worrying way across the window:
// the mean of the first third vs the last third differs by at least `change`.
export function trendsWorse(values, { direction = "low", change = 1, need = 6 } = {}) {
  const v = values.filter(finite);
  if (v.length < need) return false;
  const third = Math.max(1, Math.floor(v.length / 3));
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const first = avg(v.slice(0, third));
  const last = avg(v.slice(-third));
  return direction === "low" ? first - last >= change : last - first >= change;
}
