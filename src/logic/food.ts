import type { DayMark, Entry, Food, Meal, Nutrition } from "@/data/types";

export const MEALS: { id: Meal; name: string }[] = [
  { id: "breakfast", name: "Breakfast" },
  { id: "lunch", name: "Lunch" },
  { id: "dinner", name: "Dinner" },
  { id: "snacks", name: "Snacks" },
];

/** The meals that make a day complete. Snacks never count. */
const MAIN_MEALS: Meal[] = ["breakfast", "lunch", "dinner"];

export function mealName(meal: Meal): string {
  return MEALS.find((m) => m.id === meal)!.name;
}

export function scale(n: Nutrition, quantity: number): Nutrition {
  return { kcal: n.kcal * quantity, protein: n.protein * quantity, carbs: n.carbs * quantity, fat: n.fat * quantity };
}

/** Adds exact values. Round only when showing them. */
export function totals(entries: Pick<Entry, "nutrition" | "quantity">[]): Nutrition {
  const sum: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const entry of entries) {
    const n = scale(entry.nutrition, entry.quantity);
    sum.kcal += n.kcal;
    sum.protein += n.protein;
    sum.carbs += n.carbs;
    sum.fat += n.fat;
  }
  return sum;
}

export function mainMealsLogged(entries: Pick<Entry, "meal">[]): Meal[] {
  return MAIN_MEALS.filter((meal) => entries.some((entry) => entry.meal === meal));
}

/** The user's own choice wins. Otherwise a day is complete once all three main meals are logged. */
export function isDayComplete(entries: Pick<Entry, "meal">[], mark?: DayMark): boolean {
  if (mark) return mark === "complete";
  return mainMealsLogged(entries).length === MAIN_MEALS.length;
}

export function searchFoods(foods: Food[], query: string): Food[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return foods
    .filter((food) => words.every((word) => food.name.toLowerCase().includes(word)))
    .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || a.name.localeCompare(b.name));
}

export function recentFoods(foods: Food[], limit = 5): Food[] {
  return foods
    .filter((food) => food.lastUsedAt)
    .sort((a, b) => b.lastUsedAt! - a.lastUsedAt!)
    .slice(0, limit);
}

export type Training = { name: string; state: "next" | "active" | "done" };

/** One plain sentence about the day. It reports; it never judges. */
export function daySentence(entries: Pick<Entry, "meal">[], mark: DayMark | undefined, training?: Training): string {
  const foodDone = isDayComplete(entries, mark);
  if (foodDone && training?.state === "done") return `Food and ${training.name} are both done.`;

  const logged = mainMealsLogged(entries);
  const list = logged.length > 1 ? `${logged.slice(0, -1).join(", ")} and ${logged.at(-1)}` : logged[0];
  const food = foodDone
    ? "Food is done for today"
    : list
      ? `${list[0]!.toUpperCase()}${list.slice(1)} ${logged.length > 1 ? "are" : "is"} logged`
      : "Your day is open";
  if (!training) return `${food}.`;
  const verb = { next: "is next", active: "is in progress", done: "is done" }[training.state];
  return `${food}, and ${training.name} ${verb}.`;
}
