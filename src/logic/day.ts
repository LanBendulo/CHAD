import type { Meal } from "@/data/types";

const ZONE = "Asia/Manila";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const hourFormat = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", hourCycle: "h23" });
const titleFormat = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "long", month: "long", day: "numeric" });
const dateFormat = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, year: "numeric", month: "long", day: "numeric" });

/** The Manila calendar day as YYYY-MM-DD, wherever the phone is. */
export function manilaDay(at: number): string {
  return dayFormat.format(at);
}

export function dayTitle(at: number): string {
  return titleFormat.format(at);
}

/** With the year, for things that may be old. */
export function fullDate(at: number): string {
  return dateFormat.format(at);
}

/** A sensible starting meal for the time of day. */
export function mealForTime(at: number): Meal {
  const hour = Number(hourFormat.format(at));
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 18 && hour < 22) return "dinner";
  return "snacks";
}
