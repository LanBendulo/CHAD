import { describe, expect, it } from "vitest";
import { adjustRest, clock, secondsLeft, shareLeft } from "./rest";

const rest = { startedAt: 0, endsAt: 90_000 };

describe("rest timer", () => {
  it("is right after any gap, such as a locked screen", () => {
    expect(secondsLeft(rest, 0)).toBe(90);
    expect(secondsLeft(rest, 60_500)).toBe(30);
    expect(secondsLeft(rest, 3_600_000)).toBe(0);
    expect(shareLeft(rest, 45_000)).toBe(0.5);
    expect(shareLeft(rest, 100_000)).toBe(0);
  });

  it("never shows more than the full rest when the screen's clock lags", () => {
    expect(secondsLeft({ startedAt: 1000, endsAt: 91_000 }, 800)).toBe(90);
  });

  it("adds and removes time without ending in the past", () => {
    expect(secondsLeft(adjustRest(rest, 15, 0), 0)).toBe(105);
    expect(secondsLeft(adjustRest(rest, -15, 80_000), 80_000)).toBe(0);
  });

  it("formats time", () => {
    expect([clock(5), clock(75), clock(600), clock(3725)]).toEqual(["0:05", "1:15", "10:00", "1:02:05"]);
  });
});
