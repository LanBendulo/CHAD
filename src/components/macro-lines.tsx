import type { Nutrition } from "@/data/types";

const MACROS = [
  { key: "protein", name: "Protein", fill: "bg-brand" },
  { key: "carbs", name: "Carbs", fill: "bg-carbs" },
  { key: "fat", name: "Fat", fill: "bg-fat" },
] as const;

/** Going over a target just shows a full line and the numbers. */
export function MacroLines({ eaten, targets }: { eaten: Nutrition; targets: Nutrition }) {
  return (
    <dl className="grid grid-cols-3 gap-4">
      {MACROS.map(({ key, name, fill }) => (
        <div key={key}>
          <dt className="text-caption text-muted">{name}</dt>
          <dd>
            <span className="number text-section font-bold">{Math.round(eaten[key])}</span> <span className="text-caption text-muted">g</span>
            <span className="my-1.5 block h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <span className={`block h-full rounded-full transition-[width] duration-[350ms] ${fill}`} style={{ width: `${targets[key] > 0 ? Math.min(100, (eaten[key] / targets[key]) * 100) : 0}%` }} />
            </span>
            <span className="text-caption text-muted">of {targets[key]} g</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
