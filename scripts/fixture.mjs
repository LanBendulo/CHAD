// Made-up data for the browser checks, as a CHAD backup from the first data version. It is never part of the app.
// Loading it through Restore also proves that old backups keep working.
import { randomUUID } from "node:crypto";

export function backupFile(now = Date.now()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(now);
  const stamp = (id = randomUUID()) => ({ id, createdAt: now, updatedAt: now });
  const nutrition = ([kcal, protein, carbs, fat]) => ({ kcal, protein, carbs, fat });
  const foods = [
    ["Steamed rice", "1 cup", [205, 4.3, 44.5, 0.4], true, 1.5],
    ["Chicken adobo", "1 bowl", [330, 32, 6, 19], false, 1],
    ["Fried egg", "1 large", [90, 6.3, 0.4, 7], true, 2],
    ["Pandesal", "1 piece", [100, 3, 18, 1.7], false, 2],
    ["Banana", "1 medium", [105, 1.3, 27, 0.4], false, 1],
    ["Whey protein", "1 scoop", [120, 24, 3, 1.5], true, 1],
    ["Pork sinigang", "1 bowl", [280, 20, 10, 18], false],
    ["Tuna in water", "1 can", [120, 26, 0, 1.5], false],
    ["Grilled chicken breast", "100 g", [165, 31, 0, 3.6], false],
    ["Rolled oats", "40 g dry", [152, 5, 27, 2.7], false],
    ["Fresh milk", "1 glass", [150, 8, 12, 8], false],
    ["Peanut butter", "1 tablespoon", [95, 3.5, 3.5, 8], false],
  ].map(([name, serving, n, favorite, lastQuantity], i) => ({
    ...stamp(), name, serving, nutrition: nutrition(n), favorite, ...(lastQuantity && { lastQuantity, lastUsedAt: now - i * 1000 }),
  }));
  const entry = (meal, name, quantity) => {
    const food = foods.find((f) => f.name === name);
    return { ...stamp(), day, meal, foodId: food.id, name, serving: food.serving, quantity, nutrition: food.nutrition };
  };
  const exercise = (exerciseId, name, repMin, repMax, restSec, last) => ({
    exerciseId, name, repMin, repMax, restSec, sets: last.map(() => ({})), last: last.map(([kg, reps]) => ({ kg, reps })),
  });
  return JSON.stringify({
    app: "CHAD",
    version: 1,
    exportedAt: now,
    tables: {
      settings: [{ ...stamp("app"), theme: "dark", mascot: true, profile: { sex: "male", age: 28, ageDay: day, heightCm: 172, activity: "moderate", goal: "lose" } }],
      targets: [{ ...stamp(), ...nutrition([2200, 130, 283, 61]), day, source: "manual" }],
      weights: [{ ...stamp(day), kg: 74 }],
      foods,
      entries: [entry("breakfast", "Pandesal", 2), entry("breakfast", "Fried egg", 2), entry("lunch", "Steamed rice", 1.5), entry("lunch", "Chicken adobo", 1)],
      routines: [{ ...stamp(), name: "Push day", order: 0, exercises: [
        exercise("bench-press", "Bench Press", 8, 10, 120, [[60, 10], [60, 9], [60, 8], [57.5, 9]]),
        exercise("overhead-press", "Overhead Press", 8, 10, 90, [[35, 9], [35, 8], [32.5, 9]]),
        exercise("incline-dumbbell-press", "Incline Dumbbell Press", 10, 12, 90, [[20, 12], [20, 11], [20, 10]]),
        exercise("triceps-pushdown", "Triceps Pushdown", 12, 15, 60, [[25, 15], [25, 14], [25, 12]]),
      ] }],
    },
  });
}

/** Waits until an element reads exactly this. Saving takes a moment, so reading at once would be too early. */
export const reads = (locator, text) => locator.and(locator.page().getByText(text, { exact: true })).waitFor();

/** Loads it the way I would: through Restore on the first screen. */
export async function seed(page, base) {
  const button = (name) => page.getByRole("button", { name });
  await page.goto(base);
  await button("Set up in Safari instead").click();
  await button("Restore from a backup").click();
  await page.locator("input[type=file]").setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(backupFile()) });
  await button("Restore this backup").click();
  await page.getByTestId("calories").waitFor();
}
