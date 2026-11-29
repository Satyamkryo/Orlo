import { describe, it, expect } from "vitest";
import { BANK, BANK_IDS, bankEntry, planId, isKnownPlanEntry } from "../src/lib/questionBank.js";
import { buildPlan, eligible, scoreFallback, roundTwoPlan, prismPickRequest, parsePrismPicks, contextOf, MAX_QUESTIONS } from "../src/lib/planner.js";
import { LINES } from "../../web/src/i18n/lines.js";
import { BUILTIN } from "../src/lib/script.js";
import { questionsFromPlan, reducer, initialState } from "../../web/src/checkin/machine.js";

const LANGS = ["en-IN", "hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"];
const BASE = { medicines: [{ id: "m1", name: "BP tablet" }, { id: "m2", name: "Sugar tablet" }], situations: [] };
// One medicine leaves room for two follow-ups (two medicines leave one).
const ONE = { medicines: [{ id: "m1", name: "BP tablet" }], situations: [] };

const dateOf = (offset, start = "2026-11-01") => new Date(Date.parse(`${start}T09:00:00+05:30`) + offset * 86400000);
const dayStr = (offset, start = "2026-11-01") =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(dateOf(offset, start));

// One check-in per day, asking what the plan said; `tweak(day, checkin)` shapes the history.
function simulate(profile, days, tweak = () => {}) {
  const history = [];
  const plans = [];
  for (let d = 0; d < days; d++) {
    const plan = buildPlan({ profile, history, now: dateOf(d) });
    plans.push(plan);
    const checkin = {
      id: `c${d}`,
      date: dayStr(d),
      plan,
      turns: plan.map((p) => ({ questionId: planId(p), transcript: "ok" })),
      record: { pain: [], ateWell: true, wentOut: true, medicines: [] },
      signals: { mood: 2.4, energy: 2, sleepPoor: 0.05, emotions: { lonely: 0.05 } },
    };
    tweak(d, checkin);
    history.push(checkin);
  }
  return { history, plans };
}

describe("the question bank", () => {
  it("has unique ids and valid kinds", () => {
    expect(new Set(BANK_IDS).size).toBe(BANK_IDS.length);
    for (const q of BANK) {
      expect(["core", "followup", "wellbeing", "condition", "reminder"]).toContain(q.kind);
      expect(Number.isInteger(q.cooldownDays) && q.cooldownDays >= 0, q.id).toBe(true);
      if (q.kind === "condition") expect(q.situations?.length, q.id).toBeGreaterThan(0);
    }
  });

  it("has every question in all 11 languages, on the client and the server", () => {
    for (const q of BANK) {
      for (const lang of LANGS) {
        expect(LINES[lang][q.id]?.trim(), `${lang}.${q.id}`).toBeTruthy();
        expect(BUILTIN[lang][q.id], `server ${lang}.${q.id}`).toBe(LINES[lang][q.id]);
        if (lang !== "en-IN") expect(LINES[lang][q.id], `${lang}.${q.id} is translated`).not.toBe(LINES["en-IN"][q.id]);
      }
    }
  });

  it("follows the rules for every question: short, one thing, gentle, no medical or condition words", () => {
    const banned = /depress|dementia|alzheimer|disease|disorder|diagnos|symptom|medic(al|ine)\b|suicid|die\b|dying/i;
    for (const q of BANK) {
      const en = LINES["en-IN"][q.id];
      expect(en.split(/\s+/).length, `${q.id} is ${en.split(/\s+/).length} words`).toBeLessThanOrEqual(12);
      expect((en.match(/\?/g) || []).length, `${q.id} asks one thing`).toBe(1);
      expect(en, q.id).not.toMatch(banned);
    }
  });

  it("includes the wellbeing questions from the spec, worded as everyday talk", () => {
    const en = (id) => LINES["en-IN"][id];
    expect(en("wb_enjoy")).toBe("Did you enjoy anything yesterday?");
    expect(en("wb_lonely")).toBe("Did you feel lonely at all?");
    expect(en("wb_worry")).toBe("Were you worried about anything?");
    expect(en("wb_energy")).toBe("Did you have the energy to do what you wanted?");
    expect(en("wb_laugh")).toBe("Did you laugh about something yesterday?");
  });

  it("knows its plan entries", () => {
    expect(planId("ask_med:m1")).toBe("ask_med");
    expect(isKnownPlanEntry("ask_med:m1")).toBe(true);
    expect(isKnownPlanEntry("ask_anything")).toBe(true);
    expect(isKnownPlanEntry("what_is_your_name")).toBe(false);
    expect(bankEntry("nope")).toBeNull();
  });
});

describe("buildPlan", () => {
  it("is 5 to 7 questions, medicines first and 'anything else' last, deterministic", () => {
    const history = simulate(BASE, 3).history;
    const plan = buildPlan({ profile: BASE, history, now: dateOf(3) });
    expect(plan.length).toBeGreaterThanOrEqual(5);
    expect(plan.length).toBeLessThanOrEqual(MAX_QUESTIONS);
    expect(plan.slice(0, 2)).toEqual(["ask_med:m1", "ask_med:m2"]);
    expect(plan.at(-1)).toBe("ask_anything");
    expect(plan).toContain("ask_meal");
    expect(plan).toContain("ask_outing");
    expect(buildPlan({ profile: BASE, history, now: dateOf(3) })).toEqual(plan);
    expect(new Set(plan).size).toBe(plan.length);
    for (const p of plan) expect(isKnownPlanEntry(p), p).toBe(true);
  });

  it("with no history it is still a full plan from the bank", () => {
    const plan = buildPlan({ profile: BASE, history: [], now: dateOf(0) });
    expect(plan.length).toBeGreaterThanOrEqual(5);
    expect(plan.length).toBeLessThanOrEqual(7);
  });

  it("with no medicines it has room for more daily questions but never more than 7", () => {
    const plan = buildPlan({ profile: { medicines: [], situations: [] }, history: [], now: dateOf(0) });
    expect(plan.some((p) => p.startsWith("ask_med"))).toBe(false);
    expect(plan.length).toBeGreaterThanOrEqual(5);
    expect(plan.length).toBeLessThanOrEqual(7);
  });

  it("stays within 7 however many medicines and pending reminders there are", () => {
    const many = { medicines: [1, 2, 3, 4, 5].map((n) => ({ id: `m${n}`, name: `Tablet ${n}` })), situations: ["diabetes"] };
    const plan = buildPlan({ profile: many, history: [], now: dateOf(0), pending: [{ reminderId: "r1" }, { reminderId: "r2" }, { reminderId: "r3" }] });
    expect(plan.filter((p) => p.startsWith("ask_med"))).toHaveLength(5);
    expect(plan.filter((p) => p.startsWith("ask_rem_done"))).toHaveLength(2);
    expect(plan.at(-1)).toBe("ask_anything");
    expect(plan).toContain("ask_meal");
  });

  it("asks about reminders that were not marked done, with the reminder id", () => {
    const plan = buildPlan({ profile: BASE, history: [], now: dateOf(0), pending: [{ reminderId: "r7" }] });
    expect(plan).toContain("ask_rem_done:r7");
    expect(plan.indexOf("ask_rem_done:r7")).toBeLessThan(plan.indexOf("ask_meal"));
  });
});

describe("the plan changes with history", () => {
  const poorSleep = (from, to) => (d, c) => {
    if (d >= from && d < to) c.signals.sleepPoor = 0.9;
  };

  it("adds a sleep follow-up after 3 poor-sleep check-ins, and not after 2", () => {
    const three = simulate(BASE, 4, poorSleep(0, 3)).history.slice(0, 3);
    expect(buildPlan({ profile: BASE, history: three, now: dateOf(3) })).toContain("fu_sleep");
    const two = simulate(BASE, 4, poorSleep(0, 2)).history.slice(0, 2);
    expect(buildPlan({ profile: BASE, history: two, now: dateOf(2) })).not.toContain("fu_sleep");
  });

  it("follows up on yesterday's pain, and on eating little", () => {
    const h = simulate(ONE, 2, (d, c) => {
      if (d === 1) {
        c.record.pain = [{ bodyPart: "knee" }];
        c.record.ateWell = false;
      }
    }).history;
    const plan = buildPlan({ profile: ONE, history: h, now: dateOf(2) });
    expect(plan).toContain("fu_pain_better");
    expect(plan).toContain("fu_eat_better");
  });

  it("asks about calling someone when they have stayed in", () => {
    const h = simulate(ONE, 3, (d, c) => (c.record.wentOut = false)).history;
    expect(buildPlan({ profile: ONE, history: h, now: dateOf(3) })).toContain("fu_call");
  });

  it("adds condition questions only for the situations the family chose", () => {
    const none = buildPlan({ profile: { ...BASE, situations: ["old_age"] }, history: [], now: dateOf(0) });
    expect(none.filter((p) => p.startsWith("cd_")).every((p) => p === "cd_walk")).toBe(true);
    const diabetic = buildPlan({ profile: { ...ONE, situations: ["diabetes"] }, history: [], now: dateOf(0) });
    expect(diabetic).toContain("cd_sugar");
    expect(eligible({ situations: ["kidney"] }, [], dateOf(0)).map((q) => q.id)).toContain("cd_swelling");
  });

  it("uses the same history to reach the same context", () => {
    const h = simulate(BASE, 5, poorSleep(0, 5)).history;
    expect(contextOf(h).sleepDrift).toBe(true);
    expect(contextOf([]).sleepDrift).toBe(false);
  });
});

describe("cooldowns and rotation over 30 days", () => {
  const profile = { ...BASE, situations: ["diabetes", "blood_pressure", "lives_alone"] };
  const { plans } = simulate(profile, 30, (d, c) => {
    // a rough patch in the middle so the follow-ups have reasons to appear
    if (d >= 10 && d < 16) {
      c.signals.sleepPoor = 0.9;
      c.record.pain = [{ bodyPart: "knee" }];
      c.record.wentOut = false;
    }
  });

  it("never asks a question again inside its cooldown", () => {
    const lastDay = new Map();
    plans.forEach((plan, d) => {
      for (const entry of plan) {
        const q = bankEntry(planId(entry));
        if (!q || q.kind === "core" || q.kind === "reminder") continue;
        if (lastDay.has(q.id)) expect(d - lastDay.get(q.id), `${q.id} on day ${d}`).toBeGreaterThanOrEqual(q.cooldownDays);
        lastDay.set(q.id, d);
      }
    });
  });

  it("asks every daily-life topic at least every 3 days", () => {
    for (const id of ["ask_meal", "ask_outing", "ask_sleep", "ask_feeling"]) {
      let gap = 0;
      plans.forEach((plan) => {
        gap = plan.includes(id) ? 0 : gap + 1;
        expect(gap, `${id} gap`).toBeLessThan(3);
      });
    }
  });

  it("asks at most one wellbeing question a day, and always 5 to 7 questions", () => {
    for (const plan of plans) {
      expect(plan.filter((p) => bankEntry(planId(p))?.kind === "wellbeing").length).toBeLessThanOrEqual(1);
      expect(plan.length).toBeGreaterThanOrEqual(5);
      expect(plan.length).toBeLessThanOrEqual(7);
    }
  });

  it("varies over time", () => {
    expect(new Set(plans.map((p) => p.join(","))).size).toBeGreaterThan(5);
  });
});

describe("picking follow-ups", () => {
  const history = simulate(BASE, 3, (d, c) => (c.signals.sleepPoor = 0.9)).history;
  const now = dateOf(3);
  const ids = () => eligible(BASE, history, now).map((q) => q.id);

  it("scoreFallback keeps at most one wellbeing question", () => {
    const picked = scoreFallback(eligible({ ...BASE, situations: ["lives_alone"] }, [], now), 4);
    expect(picked.filter((id) => bankEntry(id).kind === "wellbeing").length).toBeLessThanOrEqual(1);
  });

  it("uses Prism's picks when they are eligible, and ignores anything else", () => {
    const plan = buildPlan({ profile: BASE, history, now, picks: ["wb_laugh", "not_a_question", "fu_sleep"] });
    expect(plan).toContain("wb_laugh");
    expect(plan).not.toContain("not_a_question");
    const clean = buildPlan({ profile: BASE, history, now, picks: ["fu_pain_better"] }); // not eligible: no pain
    expect(clean).not.toContain("fu_pain_better");
  });

  it("builds a choice request over the eligible ids, one per slot", () => {
    const req = prismPickRequest({ profile: BASE, history, now });
    expect(Object.keys(req.questions)).toEqual(["slot1", "slot2"]);
    for (const q of Object.values(req.questions)) {
      expect(q.type).toBe("choice");
      expect(Object.keys(q.criteria).sort()).toEqual(ids().sort());
      expect(Object.keys(q).sort()).toEqual(["criteria", "instructions", "type"]);
    }
    expect(req.state.recent).toHaveLength(3);
    expect(prismPickRequest({ profile: { situations: [] }, history: [], now, slots: 2 })).toBeTruthy();
  });

  it("only accepts picks that were offered, once each", () => {
    const answers = {
      slot1: { type: "choice", choice: "fu_sleep" },
      slot2: { type: "choice", choice: "fu_sleep" },
    };
    expect(parsePrismPicks(answers, ids())).toEqual(["fu_sleep"]);
    expect(parsePrismPicks({ slot1: { type: "choice", choice: "made_up" } }, ids())).toEqual([]);
    expect(parsePrismPicks(null, ids())).toEqual([]);
  });

  it("round-two plan is the safe fallback", () => {
    expect(roundTwoPlan(BASE)).toEqual(["ask_med:m1", "ask_med:m2", "ask_meal", "ask_outing", "ask_anything"]);
  });
});

describe("the check-in follows the plan", () => {
  it("turns plan ids into questions, skipping medicines the profile no longer has", () => {
    const profile = { ...BASE, reminders: [{ id: "r1", type: "walk", label: "Evening walk", times: ["18:00"], days: [1] }] };
    const qs = questionsFromPlan(["ask_med:m1", "ask_med:gone", "ask_meal", "ask_sleep", "ask_rem_done:r1", "ask_rem_done:nope", "ask_anything"], profile);
    expect(qs).toEqual([
      { id: "ask_med", medicineId: "m1", medicineName: "BP tablet" },
      { id: "ask_meal" },
      { id: "ask_sleep" },
      { id: "ask_rem_done", reminderId: "r1", label: "Evening walk" },
      { id: "ask_anything" },
    ]);
    expect(questionsFromPlan(null, profile)).toEqual([]);
  });

  it("asks each planned question with its own line and keeps the reminder id on the answer", () => {
    const questions = [{ id: "ask_sleep" }, { id: "ask_rem_done", reminderId: "r1", label: "Evening walk" }, { id: "ask_anything" }];
    let st = reducer(initialState(), { type: "START", questions, language: "en-IN" });
    const lines = [];
    for (let i = 0; i < 12 && st.phase !== "listen"; i++) {
      if (st.say) lines.push(st.say.line);
      st = reducer(st, { type: "SPOKEN" });
    }
    expect(lines).toEqual(["greeting", "ask_sleep"]);
    st = reducer(st, { type: "HEARD", text: "slept well", inputMethod: "voice", prompt: "q" });
    st = reducer(st, { type: "SPOKEN" });
    expect(st.say === null && st.phase === "listen").toBe(true);
    expect(st.questions[st.qIndex].id).toBe("ask_rem_done");
    st = reducer(st, { type: "HEARD", text: "yes I walked", inputMethod: "voice", prompt: "q" });
    expect(st.answers.at(-1).reminderId).toBe("r1");
  });
});
