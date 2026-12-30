import { describe, expect, it } from "vitest";
import { dayTitle, manilaDay, mealForTime } from "./day";

describe("Manila days", () => {
  it("changes at midnight in Manila, not in UTC", () => {
    expect(manilaDay(Date.parse("2026-12-30T15:59:59Z"))).toBe("2026-12-30");
    expect(manilaDay(Date.parse("2026-12-30T16:00:00Z"))).toBe("2026-12-31");
  });

  it("crosses into a new year", () => {
    expect(manilaDay(Date.parse("2026-12-31T16:30:00Z"))).toBe("2027-01-01");
    expect(dayTitle(Date.parse("2026-12-31T16:30:00Z"))).toBe("Friday, January 1");
  });

  it("picks a meal from the Manila time", () => {
    const at = (time: string) => mealForTime(Date.parse(`2026-12-30T${time}:00+08:00`));
    expect([at("07:00"), at("12:30"), at("16:00"), at("19:00"), at("00:30")]).toEqual([
      "breakfast", "lunch", "snacks", "dinner", "snacks",
    ]);
  });
});
