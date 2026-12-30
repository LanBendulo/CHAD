import { describe, expect, it } from "vitest";
import type { Activity, Goal, Profile, Sex } from "@/data/types";
import { ageOn, calorieFloor, macroCalories, restingBurn, suggestTargets } from "./targets";

const profile = (changes: Partial<Profile> = {}): Profile => ({
  sex: "male", age: 25, ageDay: "2026-12-30", heightCm: 175, activity: "moderate", goal: "maintain", ...changes,
});
const day = "2026-12-30";

describe("calorie targets", () => {
  it("uses Mifflin-St Jeor", () => {
    expect(restingBurn("male", 75, 175, 25)).toBe(1723.75);
    expect(restingBurn("female", 60, 165, 30)).toBe(1320.25);
  });

  it("maintains, loses 15% and gains 10%", () => {
    expect(suggestTargets(profile(), 75, day)).toMatchObject({ kcal: 2670, maintenance: 2670, protein: 135, fat: 74 });
    expect(suggestTargets(profile({ goal: "lose" }), 75, day).kcal).toBe(2270);
    expect(suggestTargets(profile({ goal: "gain" }), 75, day).kcal).toBe(2940);
  });

  it("never cuts more than 500 or adds more than 300", () => {
    const big = { heightCm: 200, activity: "very" } as const;
    const { maintenance } = suggestTargets(profile(big), 130, day);
    expect(maintenance - suggestTargets(profile({ ...big, goal: "lose" }), 130, day).kcal).toBe(500);
    expect(suggestTargets(profile({ ...big, goal: "gain" }), 130, day).kcal - maintenance).toBe(300);
  });

  it("never suggests less than resting burn, or 1,500 for men and 1,200 for women", () => {
    expect(calorieFloor("male", 1300)).toBe(1500);
    expect(calorieFloor("female", 1100)).toBe(1200);
    expect(calorieFloor("female", 1450)).toBe(1450);
    for (const sex of ["male", "female"] as Sex[])
      for (const goal of ["lose", "maintain", "gain"] as Goal[])
        for (const activity of ["sedentary", "light", "very"] as Activity[])
          for (const age of [18, 45, 90])
            for (const heightCm of [140, 165, 200])
              for (const kg of [40, 60, 90, 160]) {
                const s = suggestTargets(profile({ sex, goal, activity, age, heightCm }), kg, day);
                expect(s.kcal).toBeGreaterThanOrEqual(calorieFloor(sex, restingBurn(sex, kg, heightCm, age)));
                expect(Math.abs(macroCalories(s) - s.kcal)).toBeLessThanOrEqual(6);
              }
  });

  it("says so when it raised the target to the minimum", () => {
    const small = suggestTargets(profile({ sex: "female", heightCm: 145, age: 60, activity: "sedentary", goal: "lose" }), 48, day);
    expect(small.kcal).toBe(1200);
    expect(small.why).toMatch(/safe minimum/);
  });

  it("does not suggest a cut to someone underweight or under 18", () => {
    const light = suggestTargets(profile({ goal: "lose" }), 50, day);
    expect(light.kcal).toBe(light.maintenance);
    const young = suggestTargets(profile({ goal: "lose", age: 16 }), 75, day);
    expect(young.kcal).toBe(young.maintenance);
  });

  it("lets age grow with time", () => {
    expect(ageOn(profile(), "2027-12-29")).toBe(25);
    expect(ageOn(profile(), "2027-12-30")).toBe(26);
    expect(ageOn(profile(), "2020-01-01")).toBe(25);
  });
});
