/** On every record. Times are milliseconds. IDs are random UUIDs, except for records kept once per day or week, which use the date. */
export type Stamped = { id: string; createdAt: number; updatedAt: number };

/** Left behind when a record is deleted, so a future sync knows. Never shown or counted. */
export type Deletion = { id: string; table: string; deletedAt: number };

export type Meal = "breakfast" | "lunch" | "dinner" | "snacks";
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number };

export type Food = Stamped & {
  name: string;
  serving: string;
  nutrition: Nutrition;
  favorite: boolean;
  /** Set once the food has been logged. */
  lastUsedAt?: number;
  lastQuantity?: number;
};

/** `nutrition` is a copy per serving, so editing a food never changes past days. */
export type Entry = Stamped & {
  day: string;
  meal: Meal;
  foodId?: string;
  name: string;
  serving: string;
  quantity: number;
  nutrition: Nutrition;
};

/** The user's own choice for a day. Without one, the app decides from the meals logged. */
export type DayMark = "complete" | "incomplete";

export type SetValues = { kg: number; reps: number };
export type WorkoutSet = { done?: SetValues };

export type WorkoutExercise = {
  /** Built-in exercises use the package's name for them; my own use a UUID. */
  exerciseId: string;
  name: string;
  repMin: number;
  repMax: number;
  restSec: number;
  sets: WorkoutSet[];
  /** Sets from the last workout with this exercise. */
  last: SetValues[];
  skipped?: boolean;
};

export type Routine = Stamped & { name: string; exercises: WorkoutExercise[] };

export type Workout = Stamped & {
  name: string;
  /** The day it started, even if it ends after midnight. */
  day: string;
  startedAt: number;
  endedAt?: number;
  rest?: { startedAt: number; endsAt: number };
  exercises: WorkoutExercise[];
};

export type Theme = "dark" | "light" | "system";
