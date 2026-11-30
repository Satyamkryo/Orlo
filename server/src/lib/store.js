import fs from "node:fs";
import path from "node:path";
import { migrateProfile } from "./profileOptions.js";
import { remindersOf, stampSince, istDate } from "./reminders.js";

function getDataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

export function getDbFile() {
  return path.join(getDataDir(), "db.json");
}

function ensureDir() {
  fs.mkdirSync(getDataDir(), { recursive: true });
}

// In-process write queue: every write runs after the previous one finishes.
let writeQueue = Promise.resolve();

function enqueueWrite(fn) {
  const run = writeQueue.then(fn, fn);
  // Keep the chain alive even if one write fails.
  writeQueue = run.catch(() => {});
  return run;
}

export async function readDb() {
  const file = getDbFile();
  try {
    const raw = await fs.promises.readFile(file, "utf8");
    if (!raw.trim()) return null;
    const db = JSON.parse(raw);
    // Older data still loads: Round 3 profile fields get defaults on every read.
    if (db && db.profile) db.profile = migrateProfile(db.profile);
    return db;
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    console.warn("[store] read failed, treating as empty:", err.message);
    return null;
  }
}

// Writes the file in one step: temp file, then rename. Windows can refuse the
// rename for a moment while a virus scanner or a reader has the file open, so
// that one error is retried a few times before giving up.
async function writeNow(db) {
  ensureDir();
  const file = getDbFile();
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.promises.rename(tmp, file);
      return;
    } catch (err) {
      const busy = err && (err.code === "EPERM" || err.code === "EBUSY" || err.code === "EACCES");
      if (!busy || attempt >= 5) throw err;
      await new Promise((r) => setTimeout(r, 20 * (attempt + 1)));
    }
  }
}

export async function writeDbAtomic(db) {
  return enqueueWrite(() => writeNow(db));
}

// Read, change and write as one queued step, so two overlapping updates (a save
// and the background Prism labelling of the previous check-in) never lose each other's changes.
export async function updateDb(mutator) {
  return enqueueWrite(async () => {
    const current = (await readDb()) || {};
    const next = (await mutator(current)) || current;
    await writeNow(next);
    return next;
  });
}

export async function loadOrSeed(seedFn) {
  const existing = await readDb();
  const hasData =
    existing &&
    existing.profile &&
    Array.isArray(existing.checkins) &&
    existing.checkins.length > 0;
  if (hasData) return { db: existing, seeded: false };
  const fresh = seedFn();
  await writeDbAtomic(fresh);
  console.log("[store] seeded demo data");
  return { db: fresh, seeded: true };
}

// First start: empty state (never auto-seed). Legacy databases written before
// family/link/state existed are migrated (they only ever came from the seed).
export function migrateLegacyDb(db) {
  if (db && db.state) return { db, migrated: false };
  const now = new Date().toISOString();
  const next = {
    ...(db || {}),
    family: {
      phone: (db && db.profile && db.profile.childPhone) || null,
      verified: true,
    },
    link: { code: null, expiresAt: null, linkedAt: now },
    state: { onboarded: true, linked: true, demo: true },
    profile: (db && db.profile) || null,
    checkins: (db && Array.isArray(db.checkins) && db.checkins) || [],
  };
  return { db: next, migrated: true };
}

export async function initDb(buildEmpty) {
  const existing = await readDb();
  if (!existing) {
    const fresh = buildEmpty();
    await writeDbAtomic(fresh);
    console.log("[store] initialized empty state");
    return { db: fresh, initialized: true };
  }
  const { db: migratedDb, migrated } = migrateLegacyDb(existing);
  // Older data has medicines but no reminders: build them once, tracked from today.
  let db = migratedDb;
  let changed = migrated;
  if (db.profile && !Array.isArray(db.profile.reminders)) {
    db = { ...db, profile: { ...db.profile, reminders: stampSince(remindersOf(db.profile), [], istDate(new Date())) } };
    changed = true;
  }
  if (!Array.isArray(db.reminderLog)) {
    db = { ...db, reminderLog: [] };
    changed = true;
  }
  // Family notifications (spec 2.24): the daily update time and push roles.
  // readDb already runs migrateProfile (which fills familyUpdateTime), so the
  // profile here is current; subscriptions saved before roles existed ring the
  // loved one's phone until the family subscribes its own device.
  if (Array.isArray(db.pushSubscriptions) && db.pushSubscriptions.some((s) => !s || (s.role !== "family" && s.role !== "lovedOne"))) {
    db = {
      ...db,
      pushSubscriptions: db.pushSubscriptions.map((s) =>
        s && s.role === "family" ? s : { ...(s || {}), role: "lovedOne" }
      ),
    };
    changed = true;
  }
  if (!Array.isArray(db.familyPushSent)) {
    db = { ...db, familyPushSent: [] };
    changed = true;
  }
  if (changed) {
    await writeDbAtomic(db);
    console.log("[store] migrated database");
  }
  return { db, initialized: false };
}
