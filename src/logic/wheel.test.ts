import { describe, expect, it } from "vitest";
import { readNumber, wheelValues } from "./wheel";

describe("grip wheel", () => {
  it("lists each step without rounding errors", () => {
    expect(wheelValues(0, 10, 2.5, 5)).toEqual([0, 2.5, 5, 7.5, 10]);
    expect(wheelValues(0, 0.5, 0.1, 0)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5]);
  });

  it("makes room for a typed value between steps", () => {
    expect(wheelValues(0, 10, 2.5, 6.25)).toEqual([0, 2.5, 5, 6.25, 7.5, 10]);
    expect(wheelValues(0, 10, 2.5, 99)).toEqual([0, 2.5, 5, 7.5, 10]);
  });

  it("reads typed numbers", () => {
    expect(readNumber("62,5", 0, 500, false)).toBe(62.5);
    expect(readNumber("8.6", 0, 100, true)).toBe(9);
    expect(readNumber("900", 0, 500, false)).toBe(500);
    expect([readNumber("", 0, 1, false), readNumber("abc", 0, 1, false), readNumber("1.2.3", 0, 9, false)]).toEqual([null, null, null]);
  });
});
