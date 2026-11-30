import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  remindersOf, occurrencesOn, activeOn, dueNow, applyAck, statusOf, pendingForCheckin, reminderStats,
  settleFromCheckin, stampSince, reminderTrend, pruneLog, istDate, istMinutes, addDays, weekdayOf, occurrencesBetween, MAX_SNOOZES,
} from "../src/lib/reminders.js";
import { buildAlerts } from "../src/lib/patterns.js";
import { createApp } from "../src/index.js";
import { writeDbAtomic, initDb, readDb } from "../src/lib/store.js";
import { buildEmptyDb, buildSeedDb, defaultProfile } from "../src/lib/seed.js";

const at = (s) => new Date(`${s}+05:30`);
const WALK = { id: "r3", type: "walk", label: "Evening walk", times: ["18:00"], days: [0, 1, 2, 3, 4, 5, 6] };
const BP = { id: "r1", type: "medicine", label: "BP tablet", times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], medicineId: "m1" };

describe("reminder times and days", () => {
  it("reads weekdays and dates in India", () => {
    expect(weekdayOf("2026-11-30")).toBe(1); // Monday
    expect(addDays("2026-11-30", -1)).toBe("2026-11-29");
    expect(istDate(at("2026-11-30T00:10:00"))).toBe("2026-11-30");
    expect(istMinutes(at("2026-11-30T18:05:00"))).toBe(18 * 60 + 5);
  });

  it("applies days, a single date, and the day tracking began", () => {
    const mwf = { ...WALK, days: [1, 3, 5] };
    expect(activeOn(mwf, "2026-11-30")).toBe(true); // Monday
    expect(activeOn(mwf, "2026-12-01")).toBe(false); // Tuesday
    const appt = { id: "a", type: "appointment", label: "Doctor", times: ["10:00"], date: "2026-12-03" };
    expect(activeOn(appt, "2026-12-03")).toBe(true);
    expect(activeOn(appt, "2026-12-04")).toBe(false);
    expect(activeOn({ ...WALK, since: "2026-12-01" }, "2026-11-30")).toBe(false);
    expect(occurrencesOn([WALK, BP], "2026-11-30").map((o) => o.time)).toEqual(["08:00", "18:00"]);
  });

  it("builds reminders from medicines when a profile has none, like the client", () => {
    const list = remindersOf({ medicines: [{ id: "m1", name: "BP tablet", dose: "1 tablet", time: "08:00" }] });
    expect(list[0]).toMatchObject({ id: "med_m1", type: "medicine", label: "BP tablet", times: ["08:00"], note: "1 tablet", medicineId: "m1" });
    expect(remindersOf({ medicines: [], reminders: [] })).toEqual([]);
  });

  it("stamps new reminders with today and keeps an old one's date", () => {
    const out = stampSince([{ ...WALK, since: undefined }, { ...BP }], [{ id: "r1", since: "2026-11-01" }], "2026-11-30");
    expect(out.find((r) => r.id === "r3").since).toBe("2026-11-30");
    expect(out.find((r) => r.id === "r1").since).toBe("2026-11-01");
  });
});

describe("due reminders", () => {
  const rem = [WALK];
  it("is not due before its time, due after it, and gone after 2 hours (missed)", () => {
    expect(dueNow(rem, [], at("2026-11-30T17:59:00"))).toEqual([]);
    const due = dueNow(rem, [], at("2026-11-30T18:01:00"));
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ reminderId: "r3", time: "18:00", label: "Evening walk", snoozes: 0 });
    expect(dueNow(rem, [], at("2026-11-30T20:01:00"))).toEqual([]);
    expect(statusOf({ date: "2026-11-30", time: "18:00" }, null, at("2026-11-30T20:01:00"))).toBe("missed");
    expect(statusOf({ date: "2026-11-30", time: "18:00" }, null, at("2026-11-30T19:59:00"))).toBe("pending");
  });

  it("done on time (within 30 minutes) or late, and stays done", () => {
    const early = applyAck([], { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "done", via: "voice" }, at("2026-11-30T18:20:00"));
    expect(early[0]).toMatchObject({ status: "done_on_time", via: "voice" });
    const late = applyAck([], { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "done" }, at("2026-11-30T19:10:00"));
    expect(late[0].status).toBe("done_late");
    expect(dueNow(rem, early, at("2026-11-30T18:21:00"))).toEqual([]);
  });

  it("'Later' asks again in 15 minutes, at most 3 times", () => {
    let log = [];
    const t = (hhmm) => at(`2026-11-30T${hhmm}:00`);
    log = applyAck(log, { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "later" }, t("18:02"));
    expect(dueNow(rem, log, t("18:10"))).toEqual([]);
    expect(dueNow(rem, log, t("18:18"))[0].snoozes).toBe(1);
    log = applyAck(log, { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "later" }, t("18:18"));
    log = applyAck(log, { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "later" }, t("18:40"));
    expect(log[0].snoozes).toBe(MAX_SNOOZES);
    const after = applyAck(log, { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "later" }, t("19:00"));
    expect(after[0].snoozes).toBe(MAX_SNOOZES); // a 4th "Later" is ignored
    expect(applyAck(log, { reminderId: "r3", date: "2026-11-30", time: "18:00", status: "done" }, t("19:05"))[0].status).toBe("done_late");
  });

  it("'since' drops occurrences scheduled before it", () => {
    expect(dueNow(rem, [], at("2026-11-30T18:30:00"), { since: at("2026-11-30T18:10:00").getTime() })).toEqual([]);
  });
});

describe("missed reminders in the next check-in", () => {
  const now = at("2026-11-30T09:00:00");
  it("a walk missed yesterday evening is asked about, once, and not medicines", () => {
    const pending = pendingForCheckin([WALK, BP], [], now, "2026-11-29T08:30:00+05:30");
    expect(pending).toEqual([expect.objectContaining({ reminderId: "r3", label: "Evening walk", type: "walk" })]);
  });

  it("a done one, or one from before the last check-in, is not asked", () => {
    const done = applyAck([], { reminderId: "r3", date: "2026-11-29", time: "18:00", status: "done" }, at("2026-11-29T18:10:00"));
    expect(pendingForCheckin([WALK], done, now, "2026-11-29T08:30:00+05:30")).toEqual([]);
    expect(pendingForCheckin([WALK], [], now, "2026-11-29T21:00:00+05:30")).toEqual([]);
  });

  it("is capped at 2 and ignores reminders from before they were tracked", () => {
    const many = ["a", "b", "c"].map((id) => ({ ...WALK, id }));
    expect(pendingForCheckin(many, [], now, null)).toHaveLength(2);
    expect(pendingForCheckin([{ ...WALK, since: "2026-11-30" }], [], now, null)).toEqual([]);
  });

  it("a 'yes' in the check-in settles the missed occurrences, and a confirmed medicine settles its reminder", () => {
    const log = settleFromCheckin([WALK, BP], [], [{ reminderId: "r3" }, { reminderId: "r1" }], now);
    const statuses = occurrencesBetween([WALK, BP], log, "2026-11-29", "2026-11-30", now).filter((o) => o.status !== "upcoming").map((o) => o.status);
    expect(statuses.every((s) => s === "done_late")).toBe(true);
    expect(log.every((e) => e.via === "checkin")).toBe(true);
    expect(pendingForCheckin([WALK], log, now, null)).toEqual([]);
  });

  it("keeps only the last 60 days of log", () => {
    const log = [{ reminderId: "r3", date: "2026-08-01", time: "18:00" }, { reminderId: "r3", date: "2026-11-20", time: "18:00" }];
    expect(pruneLog(log, now).map((e) => e.date)).toEqual(["2026-11-20"]);
  });
});

describe("the Reminders theme", () => {
  const profile = { parentCallName: "Maa", childName: "Rahul", checkinTime: "08:00" };
  const now = at("2026-11-30T09:00:00");
  const checkins = Array.from({ length: 9 }, (_, i) => ({
    id: `c${i}`, date: addDays("2026-11-29", -(8 - i)), turns: [], summary: "x",
    record: { medicines: [], pain: [], wentOut: true, ateWell: true }, signals: { mood: 2.4, energy: 2, emotions: {} }, features: { wordsPerAnswer: 11 },
  }));
  const doneOn = (dates) => dates.map((d) => ({ reminderId: "r3", date: d, time: "18:00", status: "done_on_time", snoozes: 0 }));

  it("fires when the walk was skipped on 3+ of the last 7 days, with evidence", () => {
    // done on 2 of the 6 finished days (today's 18:00 is still ahead)
    const log = doneOn(["2026-11-24", "2026-11-26"]);
    const alerts = buildAlerts({ profile: { ...profile, reminders: [{ ...WALK, since: "2026-11-01" }] }, checkins, now, reminderLog: log });
    const a = alerts.find((x) => x.type === "reminders");
    expect(a).toBeTruthy();
    expect(a.detail).toBe("Evening walk skipped on 4 of the last 7 days.");
    expect(a.evidence).toEqual({ count: 4, window: 7 });
  });

  it("does not fire when done, for medicines, or for days before it was tracked", () => {
    const all = doneOn(Array.from({ length: 7 }, (_, i) => addDays("2026-11-29", -i)));
    expect(buildAlerts({ profile: { ...profile, reminders: [{ ...WALK, since: "2026-11-01" }] }, checkins, now, reminderLog: all }).map((a) => a.type)).not.toContain("reminders");
    expect(buildAlerts({ profile: { ...profile, reminders: [{ ...BP, since: "2026-11-01" }] }, checkins, now, reminderLog: [] }).map((a) => a.type)).not.toContain("reminders");
    expect(buildAlerts({ profile: { ...profile, reminders: [{ ...WALK, since: "2026-11-30" }] }, checkins, now, reminderLog: [] }).map((a) => a.type)).not.toContain("reminders");
    expect(buildAlerts({ profile, checkins, now, reminderLog: [] }).map((a) => a.type)).not.toContain("reminders");
  });

  it("fires from day 1: 2 check-ins and a skipped walk give the Reminders alert and nothing else", () => {
    const two = checkins.slice(-2);
    const alerts = buildAlerts({ profile: { ...profile, reminders: [{ ...WALK, since: "2026-11-24" }] }, checkins: two, now, reminderLog: [] });
    expect(alerts.map((a) => a.type)).toEqual(["reminders"]);
    expect(alerts[0].evidence).toEqual({ count: 6, window: 7 });
    // pattern alerts still wait: the same history with no reminder gives nothing
    expect(buildAlerts({ profile, checkins: two, now, reminderLog: [] })).toEqual([]);
  });

  it("often late is only a gentle note", () => {
    const late = Array.from({ length: 5 }, (_, i) => ({ reminderId: "r3", date: addDays("2026-11-29", -i), time: "18:00", status: "done_late", snoozes: 0 }));
    const log = [...late, ...doneOn(["2026-11-24", "2026-11-25"])];
    const stats = reminderStats([{ ...WALK, since: "2026-11-01" }], log, now);
    expect(stats[0]).toMatchObject({ missedDays: 0, lateDays: 5 });
    const a = buildAlerts({ profile: { ...profile, reminders: [{ ...WALK, since: "2026-11-01" }] }, checkins, now, reminderLog: log }).find((x) => x.type === "reminders");
    expect(a.severity).toBe("info");
  });

  it("the seed shows no Reminders alert, so the demo keeps its 5 alerts", () => {
    const db = buildSeedDb(now);
    const types = buildAlerts({ profile: db.profile, checkins: db.checkins, now, reminderLog: db.reminderLog }).map((a) => a.type);
    expect(types).not.toContain("reminders");
    expect(types).toHaveLength(5);
  });
});

describe("old databases", () => {
  it("get reminders built from their medicines once, tracked from today", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-rem-old-"));
    process.env.DATA_DIR = tmp;
    const { reminders: _r, ...old } = defaultProfile();
    await writeDbAtomic({ profile: old, checkins: [], state: { onboarded: true, linked: true, demo: false } });
    await initDb(buildEmptyDb);
    const db = await readDb();
    expect(db.profile.reminders.map((r) => [r.type, r.label])).toEqual([["medicine", "BP tablet"], ["medicine", "Sugar tablet"]]);
    expect(db.profile.reminders[0].since).toBe(istDate(new Date()));
    expect(db.reminderLog).toEqual([]);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

describe("reminder API", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-rem-api-"));
  let server;
  let base;
  // A walk that came due 5 minutes ago (clamped to 00:00), so the test works at any hour.
  const dueMin = Math.max(0, istMinutes(new Date()) - 5);
  const HHMM = `${String(Math.floor(dueMin / 60)).padStart(2, "0")}:${String(dueMin % 60).padStart(2, "0")}`;
  beforeAll(async () => {
    process.env.DATA_DIR = tmp;
    const profile = { ...defaultProfile(), reminders: [{ id: "w1", type: "walk", label: "Morning walk", times: [HHMM], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" }] };
    await writeDbAtomic({ ...buildEmptyDb(), profile, state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const ack = (id, body) => fetch(`${base}/api/reminders/${id}/ack`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const due = async () => (await (await fetch(`${base}/api/reminders/due`)).json()).due;
  const today = istDate(new Date());

  it("lists a reminder that is due now, with what the loved one's app needs", async () => {
    const list = await due();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reminderId: "w1", label: "Morning walk", type: "walk", time: HHMM, date: today, snoozes: 0 });
  });

  it("rejects bad answers", async () => {
    expect((await ack("w1", { date: today, time: HHMM, status: "maybe" })).status).toBe(400);
    expect((await ack("w1", { date: "yesterday", time: HHMM, status: "done" })).status).toBe(400);
    expect((await ack("w1", { date: "2020-01-01", time: HHMM, status: "done" })).status).toBe(400);
    expect((await ack("w1", { date: today, time: "03:33", status: "done" })).status).toBe(400);
    expect((await ack("nope", { date: today, time: HHMM, status: "done" })).status).toBe(404);
    expect((await fetch(`${base}/api/reminders/due?since=garbage`)).status).toBe(400);
  });

  it("'Later' hides it and counts; 'Done' ends it, by tap or voice", async () => {
    const later = await (await ack("w1", { date: today, time: HHMM, status: "later" })).json();
    expect(later).toMatchObject({ ok: true, snoozes: 1 });
    expect(await due()).toEqual([]);
    const done = await (await ack("w1", { date: today, time: HHMM, status: "done", via: "voice" })).json();
    expect(done.status).toMatch(/^done_/);
    expect(await due()).toEqual([]);
    const db = await readDb();
    expect(db.reminderLog[0]).toMatchObject({ reminderId: "w1", via: "voice" });
  });
});

describe("a reminder not done is asked about in the next check-in", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-rem-plan-"));
  let server;
  let base;
  const dueMin = Math.max(0, istMinutes(new Date()) - 5);
  const HHMM = `${String(Math.floor(dueMin / 60)).padStart(2, "0")}:${String(dueMin % 60).padStart(2, "0")}`;
  beforeAll(async () => {
    process.env.DATA_DIR = tmp;
    const profile = { ...defaultProfile(), reminders: [{ id: "w1", type: "walk", label: "Morning walk", times: [HHMM], days: [0, 1, 2, 3, 4, 5, 6], since: "2026-01-01" }] };
    await writeDbAtomic({ ...buildEmptyDb(), profile, state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  const plan = async () => (await (await fetch(`${base}/api/plan`)).json()).plan;
  const send = (turns) => {
    const now = new Date().toISOString();
    return fetch(`${base}/api/checkins`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ startedAt: now, completedAt: now, language: "en-IN", speechProvider: "browser", turns }),
    });
  };

  it("the plan asks about it, right after the medicines", async () => {
    const p = await plan();
    expect(p).toContain("ask_rem_done:w1");
    expect(p.indexOf("ask_rem_done:w1")).toBeGreaterThan(p.indexOf("ask_med:m2"));
    expect(p.indexOf("ask_rem_done:w1")).toBeLessThan(p.indexOf("ask_meal"));
  });

  it("a 'no' leaves it missed; a 'yes' settles it and it is not asked again", async () => {
    await send([{ questionId: "ask_rem_done", reminderId: "w1", prompt: "Did you manage this today: Morning walk?", transcript: "no, my knee hurts", inputMethod: "typed" }]);
    expect((await readDb()).reminderLog || []).toEqual([]);
    const yes = await send([{ questionId: "ask_rem_done", reminderId: "w1", prompt: "Did you manage this today: Morning walk?", transcript: "yes I walked a little", inputMethod: "typed" }]);
    expect(yes.status).toBe(201);
    const log = (await readDb()).reminderLog;
    // yesterday's and today's missed occurrences are both settled
    expect(log.length).toBeGreaterThanOrEqual(1);
    for (const e of log) expect(e).toMatchObject({ reminderId: "w1", status: "done_late", via: "checkin" });
    expect(await plan()).not.toContain("ask_rem_done:w1");
  });

  it("rejects a reminder id that is not a short string", async () => {
    const res = await send([{ questionId: "ask_rem_done", reminderId: 7, transcript: "x" }]);
    expect(res.status).toBe(400);
  });
});

describe("the Reminders trend and the day view (test clock)", () => {
  const now = at("2026-11-30T21:00:00");
  const w = { ...WALK, since: "2026-11-01" };

  it("is missed exactly after 2 hours, late after 30 minutes, on time before", () => {
    const occ = { reminderId: "r3", date: "2026-11-30", time: "18:00" };
    expect(statusOf(occ, null, at("2026-11-30T19:59:00"))).toBe("pending");
    expect(statusOf(occ, null, at("2026-11-30T20:01:00"))).toBe("missed");
    const onTime = applyAck([], { ...occ, status: "done" }, at("2026-11-30T18:30:00"));
    const late = applyAck([], { ...occ, status: "done" }, at("2026-11-30T18:31:00"));
    expect(onTime[0].status).toBe("done_on_time");
    expect(late[0].status).toBe("done_late");
  });

  it("shows the worst thing per day, over 7 days, and skips days that are not over", () => {
    let log = applyAck([], { reminderId: "r3", date: "2026-11-29", time: "18:00", status: "done" }, at("2026-11-29T19:00:00")); // late
    log = applyAck(log, { reminderId: "r3", date: "2026-11-28", time: "18:00", status: "done" }, at("2026-11-28T18:05:00")); // on time
    const [t] = reminderTrend([w], log, now);
    expect(t.days).toHaveLength(7);
    const by = Object.fromEntries(t.days.map((c) => [c.date, c.status]));
    expect(by["2026-11-28"]).toBe("done_on_time");
    expect(by["2026-11-29"]).toBe("done_late");
    expect(by["2026-11-30"]).toBe("missed"); // 18:00 + 2 h has passed at 21:00
    expect(by["2026-11-27"]).toBe("missed");
    expect(t).toMatchObject({ done: 1, late: 1, missed: 5 });
    expect(reminderTrend([w], [], at("2026-11-30T17:00:00"))[0].days.at(-1).status).toBeNull(); // not over yet
    expect(reminderTrend([{ ...w, since: "2026-11-30" }], [], at("2026-11-30T17:00:00"))).toEqual([]); // nothing over
  });
});

describe("reminder summary and day API", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orlo-rem-day-"));
  let server;
  let base;
  beforeAll(async () => {
    process.env.DATA_DIR = tmp;
    const profile = { ...defaultProfile(), reminders: [{ id: "w1", type: "walk", label: "Morning walk", times: ["00:00"], days: [0, 1, 2, 3, 4, 5, 6], since: addDays(istDate(new Date()), -3) }] };
    await writeDbAtomic({ ...buildEmptyDb(), profile, state: { onboarded: true, linked: true, demo: false } });
    await new Promise((r) => {
      server = createApp().listen(0, () => r());
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r()));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("the day view lists the occurrence with its status; the summary carries the trend", async () => {
    const yesterday = addDays(istDate(new Date()), -1);
    const day = await (await fetch(`${base}/api/reminders/day?date=${yesterday}`)).json();
    expect(day.items).toEqual([expect.objectContaining({ reminderId: "w1", time: "00:00", status: "missed" })]);
    const summary = await (await fetch(`${base}/api/summary`)).json();
    expect(summary.reminders[0]).toMatchObject({ reminderId: "w1", missed: expect.any(Number) });
    expect(summary.reminders[0].missed).toBeGreaterThanOrEqual(3);
    expect((await fetch(`${base}/api/reminders/day?date=nope`)).status).toBe(400);
  });
});