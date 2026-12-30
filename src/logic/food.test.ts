import { describe, expect, it } from "vitest";
import type { Food, Meal } from "@/data/types";
import { daySentence, isDayComplete, recentFoods, searchFoods, totals } from "./food";

const meals = (...list: Meal[]) => list.map((meal) => ({ meal }));

describe("macro totals", () => {
  it("multiplies by quantity and adds up", () => {
    const rice = { kcal: 205, protein: 4.3, carbs: 44.5, fat: 0.4 };
    const egg = { kcal: 90, protein: 6.3, carbs: 0.4, fat: 7 };
    const sum = totals([{ nutrition: rice, quantity: 1.5 }, { nutrition: egg, quantity: 0.5 }]);
    expect(sum.kcal).toBeCloseTo(352.5);
    expect(sum.protein).toBeCloseTo(9.6);
    expect(sum.carbs).toBeCloseTo(66.95);
    expect(sum.fat).toBeCloseTo(4.1);
  });

  it("is zero for an empty day", () => {
    expect(totals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe("complete days", () => {
  it("needs breakfast, lunch and dinner", () => {
    expect(isDayComplete(meals("breakfast", "lunch"))).toBe(false);
    expect(isDayComplete(meals("breakfast", "lunch", "snacks", "snacks"))).toBe(false);
    expect(isDayComplete(meals("breakfast", "lunch", "dinner"))).toBe(true);
  });

  it("lets the user decide either way", () => {
    expect(isDayComplete(meals("lunch"), "complete")).toBe(true);
    expect(isDayComplete(meals("breakfast", "lunch", "dinner"), "incomplete")).toBe(false);
  });
});

describe("day sentence", () => {
  const push = (state: "next" | "active" | "done") => ({ name: "Push day", state });

  it("describes each stage of the day", () => {
    expect(daySentence([], undefined, push("next"))).toBe("Your day is open, and Push day is next.");
    expect(daySentence(meals("lunch"), undefined, push("active"))).toBe("Lunch is logged, and Push day is in progress.");
    expect(daySentence(meals("breakfast", "lunch"), undefined, push("next"))).toBe(
      "Breakfast and lunch are logged, and Push day is next.",
    );
    expect(daySentence(meals("lunch"), "complete", push("next"))).toBe("Food is done for today, and Push day is next.");
    expect(daySentence(meals("lunch"), "complete", push("done"))).toBe("Food and Push day are both done.");
  });

  it("leaves training out when there is no routine yet", () => {
    expect(daySentence([], undefined)).toBe("Your day is open.");
    expect(daySentence(meals("lunch"), "complete")).toBe("Food is done for today.");
  });

  it("still reads well when a full day is marked incomplete", () => {
    expect(daySentence(meals("breakfast", "lunch", "dinner"), "incomplete", push("next"))).toBe(
      "Breakfast, lunch and dinner are logged, and Push day is next.",
    );
  });
});

describe("finding foods", () => {
  const food = (name: string, lastUsedAt?: number): Food => ({
    id: name, createdAt: 0, updatedAt: 0, name, serving: "1", favorite: false, lastUsedAt, nutrition: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  });
  const foods = [food("Steamed rice", 1), food("Chicken adobo", 3), food("Chicken breast"), food("Egg", 2)];

  it("matches words in any order and puts recent foods first", () => {
    expect(searchFoods(foods, "chick").map((f) => f.name)).toEqual(["Chicken adobo", "Chicken breast"]);
    expect(searchFoods(foods, "breast CHICKEN").map((f) => f.name)).toEqual(["Chicken breast"]);
    expect(searchFoods(foods, "pizza")).toEqual([]);
  });

  it("lists only foods used before, newest first", () => {
    expect(recentFoods(foods, 2).map((f) => f.name)).toEqual(["Chicken adobo", "Egg"]);
  });
});
