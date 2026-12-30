// Sample data for Phase 1 only. Delete this file before Phase 2 is deployed.
import { newStamp } from "@/data/stamp";
import type { Entry, Food, Meal, Nutrition, Routine, SetValues, WorkoutExercise } from "@/data/types";

const food = (
  name: string, serving: string, [kcal, protein, carbs, fat]: [number, number, number, number],
  extra: Partial<Food> = {},
): Food => ({ ...newStamp(Date.now()), name, serving, nutrition: { kcal, protein, carbs, fat }, favorite: false, ...extra });

export const sampleTargets: Nutrition = { kcal: 2200, protein: 130, carbs: 283, fat: 61 };

export const sampleFoods: Food[] = [
  food("Steamed rice", "1 cup", [205, 4.3, 44.5, 0.4], { favorite: true, lastUsedAt: 9, lastQuantity: 1.5 }),
  food("Chicken adobo", "1 bowl", [330, 32, 6, 19], { lastUsedAt: 8, lastQuantity: 1 }),
  food("Fried egg", "1 large", [90, 6.3, 0.4, 7], { favorite: true, lastUsedAt: 7, lastQuantity: 2 }),
  food("Pandesal", "1 piece", [100, 3, 18, 1.7], { lastUsedAt: 6, lastQuantity: 2 }),
  food("Banana", "1 medium", [105, 1.3, 27, 0.4], { lastUsedAt: 5, lastQuantity: 1 }),
  food("Whey protein", "1 scoop", [120, 24, 3, 1.5], { favorite: true, lastUsedAt: 4, lastQuantity: 1 }),
  food("Pork sinigang", "1 bowl", [280, 20, 10, 18]),
  food("Tuna in water", "1 can", [120, 26, 0, 1.5]),
  food("Grilled chicken breast", "100 g", [165, 31, 0, 3.6]),
  food("Rolled oats", "40 g dry", [152, 5, 27, 2.7]),
  food("Fresh milk", "1 glass", [150, 8, 12, 8]),
  food("Peanut butter", "1 tablespoon", [95, 3.5, 3.5, 8]),
];

export function sampleEntries(day: string): Entry[] {
  const entry = (meal: Meal, name: string, quantity: number): Entry => {
    const item = sampleFoods.find((f) => f.name === name)!;
    return { ...newStamp(Date.now()), day, meal, foodId: item.id, name, serving: item.serving, quantity, nutrition: item.nutrition };
  };
  return [entry("breakfast", "Pandesal", 2), entry("breakfast", "Fried egg", 2), entry("lunch", "Steamed rice", 1.5), entry("lunch", "Chicken adobo", 1)];
}

const exercise = (
  exerciseId: string, name: string, [repMin, repMax]: [number, number], restSec: number, last: [number, number][],
): WorkoutExercise => ({
  exerciseId, name, repMin, repMax, restSec,
  sets: last.map(() => ({})),
  last: last.map(([kg, reps]): SetValues => ({ kg, reps })),
});

export const sampleRoutine: Routine = {
  ...newStamp(Date.now()),
  name: "Push day",
  exercises: [
    exercise("bench-press", "Bench Press", [8, 10], 120, [[60, 10], [60, 9], [60, 8], [57.5, 9]]),
    exercise("overhead-press", "Overhead Press", [8, 10], 90, [[35, 9], [35, 8], [32.5, 9]]),
    exercise("incline-dumbbell-press", "Incline Dumbbell Press", [10, 12], 90, [[20, 12], [20, 11], [20, 10]]),
    exercise("triceps-pushdown", "Triceps Pushdown", [12, 15], 60, [[25, 15], [25, 14], [25, 12]]),
  ],
};
