"use client";

import { Check, ChevronLeft, Minus, Plus, Search, Star } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/data/store";
import type { Food, Meal } from "@/data/types";
import { MEALS, mealName, recentFoods, scale, searchFoods } from "@/logic/food";
import { Button, IconButton } from "./button";
import { Sheet } from "./sheet";

const amount = (quantity: number) => String(Math.round(quantity * 100) / 100);
const portion = (food: Food, quantity: number) => (quantity === 1 ? food.serving : `${amount(quantity)} × ${food.serving}`);

function Row({ food, meal, onPick }: { food: Food; meal: Meal; onPick: (food: Food) => void }) {
  const { logFood, undoable } = useApp();
  const quantity = food.lastQuantity ?? 1;
  const justAdded = undoable?.kind === "food" && undoable.at === food.lastUsedAt;
  return (
    <li className="flex items-center gap-2 border-b border-line last:border-0">
      <button type="button" className="min-w-0 flex-1 py-2.5 text-left" onClick={() => onPick(food)}>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="truncate">{food.name}</span>
          {food.favorite && <Star aria-label="Favorite" className="size-3.5 shrink-0 fill-current text-muted" />}
        </span>
        <span className="block truncate text-caption text-muted">
          {portion(food, quantity)}, {Math.round(food.nutrition.kcal * quantity)} kcal
        </span>
      </button>
      <IconButton
        label={`Add ${food.name}, ${portion(food, quantity)}, to ${mealName(meal).toLowerCase()}`}
        className={justAdded ? "bg-success text-on-fill" : "bg-raised"}
        onClick={() => logFood(food, meal, quantity)}
      >
        {justAdded ? <Check aria-hidden /> : <Plus aria-hidden />}
      </IconButton>
    </li>
  );
}

function List({ title, foods, ...row }: { title: string; foods: Food[]; meal: Meal; onPick: (food: Food) => void }) {
  if (foods.length === 0) return null;
  return (
    <section className="mt-5">
      <h3 className="text-caption font-semibold text-muted">{title}</h3>
      <ul>{foods.map((food) => <Row key={food.id} food={food} {...row} />)}</ul>
    </section>
  );
}

function Quantity({ food, meal, onLogged }: { food: Food; meal: Meal; onLogged: () => void }) {
  const { logFood } = useApp();
  const [text, setText] = useState(amount(food.lastQuantity ?? 1));
  const quantity = Number(text.replace(",", "."));
  const valid = Number.isFinite(quantity) && quantity > 0 && quantity <= 100;
  const n = scale(food.nutrition, valid ? quantity : 0);
  const step = (by: number) => setText(amount(Math.max(0.5, (valid ? quantity : 0) + by)));
  return (
    <div className="enter pt-6">
      <h3 className="text-title font-bold">{food.name}</h3>
      <p className="text-muted">Per {food.serving}: {Math.round(food.nutrition.kcal)} kcal</p>

      <div className="mt-8 flex items-center justify-center gap-4">
        <IconButton label="Less" className="bg-raised" disabled={!valid || quantity <= 0.5} onClick={() => step(-0.5)}><Minus aria-hidden /></IconButton>
        <label className="text-center">
          <input
            value={text}
            inputMode="decimal"
            enterKeyHint="done"
            aria-invalid={!valid}
            className="number w-40 rounded-panel bg-raised py-3 text-center text-hero font-bold"
            onChange={(event) => setText(event.target.value)}
            onFocus={(event) => event.target.select()}
          />
          <span className="mt-1 block text-caption text-muted">servings</span>
        </label>
        <IconButton label="More" className="bg-raised" disabled={valid && quantity >= 100} onClick={() => step(0.5)}><Plus aria-hidden /></IconButton>
      </div>

      <p className="mt-6 text-center" aria-live="polite">
        {valid ? (
          <>
            <span className="number text-section font-bold">{Math.round(n.kcal)}</span> kcal
            <span className="block text-muted">{Math.round(n.protein)} g protein, {Math.round(n.carbs)} g carbs, {Math.round(n.fat)} g fat</span>
          </>
        ) : "Enter a quantity above 0, up to 100."}
      </p>

      <Button look="main" className="mt-8 min-h-14 w-full" disabled={!valid} onClick={() => { logFood(food, meal, quantity); onLogged(); }}>
        Log to {mealName(meal).toLowerCase()}
      </Button>
    </div>
  );
}

export function FoodSheet({ open, startMeal, onClose }: { open: boolean; startMeal: Meal; onClose: () => void }) {
  const { foods, undoable, undo } = useApp();
  const [meal, setMeal] = useState(startMeal);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Food | null>(null);
  const added = undoable?.kind === "food" ? undoable : undefined;
  const searching = query.trim() !== "";
  const found = searching ? searchFoods(foods, query) : [];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log food"
      tall
      leading={picked && (
        <button type="button" className="pressable -ml-2 flex min-h-11 items-center pr-3" onClick={() => setPicked(null)}><ChevronLeft aria-hidden />Back</button>
      )}
      top={
        <>
          <div className="flex rounded-full bg-raised p-0.5" role="group" aria-label="Meal">
            {MEALS.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === meal}
                className={`min-h-11 flex-1 rounded-full text-caption font-semibold ${id === meal ? "bg-ink text-bg" : "text-ink"}`}
                onClick={() => setMeal(id)}
              >
                {name}
              </button>
            ))}
          </div>
          {!picked && (
            <label className="mt-3 flex items-center gap-2 rounded-full bg-raised px-4 has-focus-visible:outline-3 has-focus-visible:outline-ink">
              <Search aria-hidden className="size-5 shrink-0 text-muted" />
              <input
                data-autofocus
                type="search"
                value={query}
                aria-label="Search foods"
                placeholder="Search foods"
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint="search"
                className="min-h-11 w-full bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          )}
          <div role="status" className={added && !picked ? "mt-2 flex min-h-11 items-center justify-between gap-3" : ""}>
            {added && !picked && (
              <>
                <span className="min-w-0 truncate">{added.label}</span>
                <button type="button" className="pressable min-h-11 shrink-0 px-2 font-semibold underline underline-offset-4" onClick={undo}>Undo</button>
              </>
            )}
          </div>
        </>
      }
    >
      {picked ? (
        <Quantity food={picked} meal={meal} onLogged={() => { setPicked(null); setQuery(""); }} />
      ) : searching ? (
        found.length > 0
          ? <List title="Results" foods={found} meal={meal} onPick={setPicked} />
          : <p className="mt-10 text-center text-muted">No food matches “{query.trim()}”.</p>
      ) : (
        <>
          {foods.length === 0 && <p className="mt-10 text-center text-muted">No foods yet. Adding your own arrives in Phase 3.</p>}
          <List title="Recent" foods={recentFoods(foods)} meal={meal} onPick={setPicked} />
          <List title="Favorites" foods={foods.filter((f) => f.favorite)} meal={meal} onPick={setPicked} />
        </>
      )}
    </Sheet>
  );
}
