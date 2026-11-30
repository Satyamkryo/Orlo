import { describe, it, expect } from "vitest";
import { activeStep, phoneChip, phoneLabel } from "../../web/src/lib/showcaseSteps.js";

const chips = (state, hasToday) => {
  const step = activeStep(state, hasToday);
  return { step, left: phoneChip("family", step), right: phoneChip("loved", step) };
};

describe("showcase step chips", () => {
  it("before a phone picks a role it is neutral", () => {
    expect(phoneLabel(null, 1)).toBe("Phone 1");
    expect(phoneLabel("family", 1)).toBe("Family app");
    expect(phoneLabel("loved", 2)).toBe("Loved one's app");
    expect(phoneChip(null, 1)).toEqual({ hint: "Tap Get started, then choose whose phone this is", active: true });
  });

  it("before setup: the family phone is on step 1", () => {
    const c = chips({ onboarded: false, linked: false }, false);
    expect(c.left).toEqual({ hint: "Step 1 \u00b7 Set up as the family member", active: true });
    expect(c.right.hint).toBe("Step 2 \u00b7 Enter the code, then talk");
    expect(c.right.active).toBe(false);
  });

  it("while the link code is showing, both phones are on step 2", () => {
    const c = chips({ onboarded: true, linked: false }, false);
    expect(c.step).toBe(2);
    expect(c.left.hint).toMatch(/^Step 2 /);
    expect(c.left.active).toBe(true);
    expect(c.right).toEqual({ hint: "Step 2 \u00b7 Enter the code, then talk", active: true });
  });

  it("linked but no check-in yet: step 3, not step 4", () => {
    const c = chips({ onboarded: true, linked: true }, false);
    expect(c.left.hint).toMatch(/^Step 3 /);
    expect(c.right.hint).toMatch(/^Step 3 \u00b7 Tap Orlo/);
  });

  it("step 4 only after today's first saved check-in", () => {
    const c = chips({ onboarded: true, linked: true }, true);
    expect(c.left).toEqual({ hint: "Step 4 \u00b7 See the update and alerts", active: true });
    expect(c.right.active).toBe(false);
  });
});
