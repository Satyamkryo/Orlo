import fs from "node:fs";
import path from "node:path";
import { kolkataDateString } from "./patterns.js";

// Sarvam daily-call counter. Stored in $DATA_DIR/usage.json as
// { date: "YYYY-MM-DD", calls: number }, reset when the date changes.
// Only real API calls count — cache hits never reach this module.

function getUsageFile() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  return path.join(dir, "usage.json");
}

export function todayString(now = new Date()) {
  return kolkataDateString(now);
}

export async function readUsage(now = new Date()) {
  const today = todayString(now);
  try {
    const raw = await fs.promises.readFile(getUsageFile(), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === today && typeof parsed.calls === "number") {
      return parsed;
    }
  } catch (err) {
    if (!err || err.code !== "ENOENT") {
      console.warn("[usage] read failed, starting fresh:", err.message);
    }
  }
  return { date: today, calls: 0 };
}

export async function recordCall(now = new Date()) {
  const file = getUsageFile();
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const current = await readUsage(now);
  const next = { date: current.date, calls: current.calls + 1 };
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(next), "utf8");
  await fs.promises.rename(tmp, file);
  return next;
}

// Returns true when one more real call is allowed under the limit.
// Empty/zero/NaN limit = no limit.
export async function canCall(limit, now = new Date()) {
  const n = Number(limit);
  if (!n || n <= 0) return true;
  const usage = await readUsage(now);
  return usage.calls < n;
}
