import { describe, it, expect } from "vitest";
import { partOfDay, greetingLineId } from "../src/lib/timeOfDay.js";
import * as web from "../../web/src/lib/timeOfDay.js";
import { LINES } from "../../web/src/i18n/lines.js";
import { BUILTIN } from "../src/lib/script.js";

const at = (hhmm) => new Date(`2026-11-30T${hhmm}:00+05:30`);

describe("time of day in India", () => {
  it("splits the day into morning, afternoon and evening", () => {
    expect(partOfDay(at("05:00"))).toBe("morning");
    expect(partOfDay(at("11:59"))).toBe("morning");
    expect(partOfDay(at("12:00"))).toBe("afternoon");
    expect(partOfDay(at("16:59"))).toBe("afternoon");
    expect(partOfDay(at("17:00"))).toBe("evening");
    expect(partOfDay(at("23:30"))).toBe("evening");
    expect(partOfDay(at("02:00"))).toBe("evening"); // never "good morning" at night
  });

  it("picks the matching backup greeting, the same on client and server", () => {
    for (const t of ["07:00", "13:00", "19:00", "01:00"]) expect(web.greetingLineId(at(t))).toBe(greetingLineId(at(t)));
    expect(greetingLineId(at("08:00"))).toBe("greeting");
    expect(greetingLineId(at("14:00"))).toBe("greeting_afternoon");
    expect(greetingLineId(at("20:00"))).toBe("greeting_evening");
  });

  it("has all three greetings in every language, client and server", () => {
    for (const [lang, lines] of Object.entries(LINES)) {
      for (const id of ["greeting", "greeting_afternoon", "greeting_evening"]) {
        expect(lines[id], `${lang} ${id}`).toMatch(/\{parent\}/);
        expect((BUILTIN[lang] || {})[id], `server ${lang} ${id}`).toBe(lines[id]);
      }
    }
  });
});
