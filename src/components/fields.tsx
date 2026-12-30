import type { ReactNode } from "react";

/** A number typed as text, with the right keypad. Read it with `within`. */
export function NumberField({ label, unit, value, onChange, whole, error }: {
  label: string; unit?: string; value: string; onChange: (value: string) => void; whole?: boolean; error?: string;
}) {
  return (
    <label className="block py-2">
      <span className="flex min-h-12 items-center justify-between gap-4">
        <span className="font-medium">{label}</span>
        <span className="flex items-center gap-2">
          <input
            value={value}
            inputMode={whole ? "numeric" : "decimal"}
            enterKeyHint="done"
            autoComplete="off"
            aria-invalid={!!error}
            className={`number min-h-12 w-26 rounded-pad border bg-raised px-3 text-right text-section font-semibold ${error ? "border-ink" : "border-transparent"}`}
            onChange={(event) => onChange(event.target.value)}
            onFocus={(event) => event.target.select()}
          />
          <span className="w-9 text-muted">{unit}</span>
        </span>
      </span>
      {error && <span role="alert" className="mt-1 block text-caption">{error}</span>}
    </label>
  );
}

/** The typed number if it is in range, else null. */
export function within(text: string, [min, max]: readonly [number, number], whole = false): number | null {
  const value = Number(text.trim().replace(",", "."));
  if (text.trim() === "" || !Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value))) return null;
  return value;
}

type Option<T extends string> = { id: T; name: string };

/** Two to four short choices side by side. */
export function Segments<T extends string>({ label, options, value, onChange }: { label: ReactNode; options: Option<T>[]; value?: T; onChange: (id: T) => void }) {
  return (
    <fieldset className="pb-3">
      <legend className="mb-2 pt-4 font-medium">{label}</legend>
      <div className="flex rounded-full bg-raised p-0.5">
        {options.map(({ id, name }) => (
          <label key={id} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full font-medium has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-ink">
            <input type="radio" name={options.map((o) => o.id).join()} className="sr-only" checked={value === id} onChange={() => onChange(id)} />{name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Longer choices, one per line, with a mark on the chosen one. */
export function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: (Option<T> & { note: string })[]; value?: T; onChange: (id: T) => void }) {
  return (
    <fieldset className="pb-3">
      <legend className="pt-4 font-medium">{label}</legend>
      <div className="divide-y divide-line">
        {options.map(({ id, name, note }) => (
          <label key={id} className="group flex min-h-15 cursor-pointer items-center gap-3 py-2 has-focus-visible:outline-3 has-focus-visible:outline-ink">
            <input type="radio" name={label} className="sr-only" checked={value === id} onChange={() => onChange(id)} />
            <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-muted group-has-checked:border-7 group-has-checked:border-ink" />
            <span>{name}<span className="block text-caption text-muted">{note}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
