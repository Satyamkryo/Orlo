import { describe, it, expect } from "vitest";
import { generateCode, codeExpiry, isCodeValid, claimLink } from "../src/lib/link.js";

describe("link codes", () => {
  it("generates 6-digit codes that don't start with 0", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateCode();
      expect(code).toMatch(/^[1-9]\d{5}$/);
    }
  });

  it("claim succeeds for a fresh code", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    const link = { code: "482913", expiresAt: codeExpiry(now), linkedAt: null };
    expect(claimLink(link, "482913", now)).toEqual({ ok: true });
    expect(isCodeValid(link, "482913", now)).toBe(true);
  });

  it("claim fails for a wrong code", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    const link = { code: "482913", expiresAt: codeExpiry(now), linkedAt: null };
    expect(claimLink(link, "000000", now)).toEqual({ ok: false, reason: "wrong" });
  });

  it("claim fails when the code expired", () => {
    const issued = new Date("2026-11-27T09:00:00+05:30");
    const late = new Date("2026-11-28T09:00:01+05:30");
    const link = { code: "482913", expiresAt: codeExpiry(issued), linkedAt: null };
    expect(claimLink(link, "482913", late)).toEqual({ ok: false, reason: "expired" });
    expect(isCodeValid(link, "482913", late)).toBe(false);
  });

  it("claim fails when no code exists yet", () => {
    const now = new Date("2026-11-28T09:00:00+05:30");
    expect(claimLink(null, "482913", now)).toEqual({ ok: false, reason: "no-code" });
    expect(claimLink({ code: null, expiresAt: null, linkedAt: null }, "482913", now)).toEqual({
      ok: false,
      reason: "no-code",
    });
  });
});
