import type { Activity, Nutrition, Profile, Sex } from "@/data/types";

const ACTIVITY: Record<Activity, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very: 1.9 };

/** Accepted ranges, wide enough for any adult and narrow enough to catch typing mistakes. */
export const LIMITS = {
  age: [15, 100],
  heightCm: [120, 230],
  kg: [30, 300],
  kcal: [1, 10_000],
  grams: [0, 1000],
} as const;

export function ageOn(profile: Pick<Profile, "age" | "ageDay">, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(profile.ageDay.slice(0, 4));
  const before = day.slice(5) < profile.ageDay.slice(5) ? 1 : 0;
  return profile.age + Math.max(0, years - before);
}

/** Mifflin-St Jeor: calories burned at rest. */
export function restingBurn(sex: Sex, kg: number, heightCm: number, age: number): number {
  return 10 * kg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
}

/** No suggested target ever goes below this: resting burn, or a fixed minimum if that is higher. */
export function calorieFloor(sex: Sex, resting: number): number {
  return Math.max(resting, sex === "male" ? 1500 : 1200);
}

export type Suggestion = Nutrition & { maintenance: number; why: string };

export function suggestTargets(profile: Profile, kg: number, day: string): Suggestion {
  const age = ageOn(profile, day);
  const resting = restingBurn(profile.sex, kg, profile.heightCm, age);
  const maintenance = resting * ACTIVITY[profile.activity];
  const floor = calorieFloor(profile.sex, resting);
  // Losing weight isn't suggested to someone who is underweight or still growing.
  const canLose = age >= 18 && kg / (profile.heightCm / 100) ** 2 >= 18.5;

  let kcal = maintenance;
  let why = "This should keep your weight steady.";
  if (profile.goal === "lose" && canLose) {
    kcal -= Math.min(maintenance * 0.15, 500);
    why = "A little below what you burn, for slow and steady loss.";
  } else if (profile.goal === "lose") {
    why = "Set to keep your weight steady. Eating less isn't suggested for your age or weight.";
  } else if (profile.goal === "gain") {
    kcal += Math.min(maintenance * 0.1, 300);
    why = "A little above what you burn, for slow and steady gain.";
  }
  if (kcal < floor) {
    kcal = floor;
    why = "Raised to a safe minimum for you.";
  }

  // Round to 10s, but never round down through the floor.
  kcal = Math.max(Math.round(kcal / 10), Math.ceil(floor / 10)) * 10;
  const protein = Math.round(kg * 1.8);
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, maintenance: Math.round(maintenance / 10) * 10, why };
}

export function macroCalories(n: Pick<Nutrition, "protein" | "carbs" | "fat">): number {
  return n.protein * 4 + n.carbs * 4 + n.fat * 9;
}
