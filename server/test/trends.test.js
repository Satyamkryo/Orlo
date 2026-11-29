import { describe, it, expect } from "vitest";
import {
  wordCount, median, wordsPerAnswer, usualWords, moodOf, byDate, weeklyPain, todayStatus, clockTime, wordsVsUsual,
} from "../../web/src/lib/trends.js";

const turn = (questionId, transcript, inputMethod = "voice") => ({ questionId, transcript, inputMethod });

describe("dashboard trends", () => {
  it("counts words and medians", () => {
    expect(wordCount("  rice and   dal ")).toBe(3);
    expect(wordCount("")).toBe(0);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("averages words over open voice or typed answers only", () => {
    const c = {
      turns: [
        turn("ask_med", "yes I took it today", "voice"),
        turn("ask_meal", "rice and dal", "voice"),
        turn("ask_outing", "no", "button"),
        turn("ask_anything", "my knee hurts a little today", "typed"),
      ],
    };
    expect(wordsPerAnswer(c)).toBe((3 + 6) / 2);
    expect(wordsPerAnswer({ turns: [turn("ask_meal", "")] })).toBeNull();
    expect(usualWords([c, { turns: [turn("ask_meal", "one two three four five six seven eight")] }])).toBe(6.25);
  });

  it("reads mood from the analysis score, else the word-list word", () => {
    expect(moodOf({ signals: { mood: 1.3 }, record: { mood: "ok" } })).toEqual({ score: 1, word: "Low" });
    expect(moodOf({ signals: { mood: 9 } }).score).toBe(4);
    expect(moodOf({ record: { mood: "low" } })).toEqual({ score: 1, word: "Low" });
    expect(moodOf({ record: { mood: "ok" } })).toEqual({ score: 3, word: "Good" });
    expect(moodOf({ record: {} })).toBeNull();
  });

  it("keeps the latest check-in per date", () => {
    const map = byDate([
      { id: "a", date: "2026-11-30", completedAt: "2026-11-30T03:00:00Z" },
      { id: "b", date: "2026-11-30", completedAt: "2026-11-30T09:00:00Z" },
    ]);
    expect(map.get("2026-11-30").id).toBe("b");
  });

  it("buckets pain days by week, newest bucket last", () => {
    const dates = Array.from({ length: 30 }, (_, i) => `d${String(i).padStart(2, "0")}`);
    const pain = new Map([
      ["d29", { record: { pain: [{}] } }],
      ["d28", { record: { pain: [{}] } }],
      ["d10", { record: { pain: [{}] } }],
      ["d03", { record: { pain: [] } }],
    ]);
    const buckets = weeklyPain(dates, pain);
    expect(buckets).toHaveLength(5);
    expect(buckets[4]).toMatchObject({ to: "d29", count: 2, size: 7 });
    expect(buckets[0].size).toBe(2);
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(3);
  });

  it("describes today's status, the time and words versus usual", () => {
    expect(todayStatus(null)).toBe("none");
    expect(todayStatus({})).toBe("done");
    expect(todayStatus({ partial: true })).toBe("partial");
    expect(clockTime("2026-11-30T02:34:00Z")).toBe("8:04 AM");
    expect(wordsVsUsual(10, 40)).toBe("fewer words than usual");
    expect(wordsVsUsual(40, 40)).toBe("about the usual number of words");
    expect(wordsVsUsual(80, 40)).toBe("more words than usual");
    expect(wordsVsUsual(null, 40)).toBeNull();
  });
});
