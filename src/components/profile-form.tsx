"use client";

import { useState } from "react";
import type { Activity, Goal, Profile, Sex } from "@/data/types";
import { manilaDay } from "@/logic/day";
import { ageOn, LIMITS } from "@/logic/targets";
import { Button } from "./button";
import { Choices, NumberField, Segments, within } from "./fields";

const SEXES: { id: Sex; name: string }[] = [{ id: "female", name: "Female" }, { id: "male", name: "Male" }];
const GOALS: { id: Goal; name: string }[] = [{ id: "lose", name: "Lose" }, { id: "maintain", name: "Maintain" }, { id: "gain", name: "Gain" }];
const ACTIVITIES: { id: Activity; name: string; note: string }[] = [
  { id: "sedentary", name: "Mostly sitting", note: "Little or no exercise" },
  { id: "light", name: "Lightly active", note: "Exercise 1 to 3 days a week" },
  { id: "moderate", name: "Moderately active", note: "Exercise 3 to 5 days a week" },
  { id: "active", name: "Very active", note: "Hard exercise 6 to 7 days a week" },
  { id: "very", name: "Extremely active", note: "Physical job and hard training" },
];

/** The six questions behind the calorie estimate. */
export function ProfileForm({ start, startKg, submit, onSubmit }: { start?: Profile; startKg?: number; submit: string; onSubmit: (profile: Profile, kg: number) => void }) {
  const [day] = useState(() => manilaDay(Date.now()));
  const [sex, setSex] = useState(start?.sex);
  const [age, setAge] = useState(start ? String(ageOn(start, day)) : "");
  const [height, setHeight] = useState(start ? String(start.heightCm) : "");
  const [weight, setWeight] = useState(startKg ? String(startKg) : "");
  const [activity, setActivity] = useState(start?.activity);
  const [goal, setGoal] = useState(start?.goal);
  const [tried, setTried] = useState(false);

  const values = { age: within(age, LIMITS.age, true), heightCm: within(height, LIMITS.heightCm), kg: within(weight, LIMITS.kg) };
  const range = ([min, max]: readonly [number, number], unit = "") => `Enter a number from ${min} to ${max}${unit}.`;
  const missing = !sex || !activity || !goal || Object.values(values).includes(null);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (missing) return setTried(true);
        onSubmit({ sex, activity, goal, age: values.age!, ageDay: day, heightCm: values.heightCm! }, values.kg!);
      }}
    >
      <Segments label="Sex" options={SEXES} value={sex} onChange={setSex} />
      <NumberField label="Age" unit="yrs" whole value={age} onChange={setAge} error={tried && values.age === null ? `Enter a whole number from ${LIMITS.age[0]} to ${LIMITS.age[1]}.` : undefined} />
      <NumberField label="Height" unit="cm" value={height} onChange={setHeight} error={tried && values.heightCm === null ? range(LIMITS.heightCm, " cm") : undefined} />
      <NumberField label="Weight" unit="kg" value={weight} onChange={setWeight} error={tried && values.kg === null ? range(LIMITS.kg, " kg") : undefined} />
      <Choices label="Activity" options={ACTIVITIES} value={activity} onChange={setActivity} />
      <Segments label="Goal" options={GOALS} value={goal} onChange={setGoal} />
      {tried && missing && <p role="alert" className="py-2 text-center">Answer every question to continue.</p>}
      <Button type="submit" look="main" className="mt-3 min-h-14 w-full">{submit}</Button>
    </form>
  );
}
