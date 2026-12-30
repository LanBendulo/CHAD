"use client";

import { useState } from "react";
import type { Nutrition, Targets } from "@/data/types";
import { LIMITS, macroCalories, type Suggestion } from "@/logic/targets";
import { Button } from "./button";
import { NumberField, within } from "./fields";

const FIELDS = [
  { key: "kcal", name: "Calories", unit: "kcal", limit: LIMITS.kcal },
  { key: "protein", name: "Protein", unit: "g", limit: LIMITS.grams },
  { key: "carbs", name: "Carbs", unit: "g", limit: LIMITS.grams },
  { key: "fat", name: "Fat", unit: "g", limit: LIMITS.grams },
] as const;

const asText = (n: Nutrition) => ({ kcal: String(n.kcal), protein: String(n.protein), carbs: String(n.carbs), fat: String(n.fat) });

/** Any target is allowed. The suggestion is one tap away. */
export function TargetsForm({ start, suggestion, submit, onSubmit }: {
  start: Nutrition; suggestion: Suggestion; submit: string; onSubmit: (targets: Nutrition, source: Targets["source"]) => void;
}) {
  const [text, setText] = useState(asText(start));
  const read = Object.fromEntries(FIELDS.map(({ key, limit }) => [key, within(text[key], limit)])) as Record<keyof Nutrition, number | null>;
  const valid = Object.values(read).every((v) => v !== null);
  const targets = read as Nutrition;
  const suggested = valid && FIELDS.every(({ key }) => targets[key] === suggestion[key]);
  const fromMacros = valid ? Math.round(macroCalories(targets)) : 0;

  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (valid) onSubmit(targets, suggested ? "estimate" : "manual"); }}>
      <div className="divide-y divide-line">
        {FIELDS.map(({ key, name, unit, limit }) => (
          <NumberField
            key={key} label={name} unit={unit} value={text[key]}
            onChange={(value) => setText((t) => ({ ...t, [key]: value }))}
            error={read[key] === null ? `Enter a number from ${limit[0]} to ${limit[1].toLocaleString("en-US")}.` : undefined}
          />
        ))}
      </div>
      <p className="mt-3 text-muted" aria-live="polite">
        {valid && Math.abs(fromMacros - targets.kcal) > 50 && `Your macros add up to ${fromMacros.toLocaleString("en-US")} kcal, not ${targets.kcal.toLocaleString("en-US")}. You can still save this.`}
      </p>
      {!suggested && <Button className="mt-3 w-full" onClick={() => setText(asText(suggestion))}>Use suggested, {suggestion.kcal.toLocaleString("en-US")} kcal</Button>}
      <Button type="submit" look="main" className="mt-3 min-h-14 w-full" disabled={!valid}>{submit}</Button>
    </form>
  );
}
