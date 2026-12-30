/** Every step from min to max, plus `extra` when a typed value falls between steps. */
export function wheelValues(min: number, max: number, step: number, extra: number): number[] {
  const count = Math.round((max - min) / step);
  const values = Array.from({ length: count + 1 }, (_, i) => round(min + i * step));
  const value = clamp(extra, min, max);
  if (!values.includes(value)) {
    values.push(value);
    values.sort((a, b) => a - b);
  }
  return values;
}

/** Reads a typed number, accepting a comma as the decimal mark. Null when it isn't a number. */
export function readNumber(text: string, min: number, max: number, whole: boolean): number | null {
  const cleaned = text.trim().replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return clamp(whole ? Math.round(value) : value, min, max);
}

function clamp(value: number, min: number, max: number): number {
  return round(Math.min(max, Math.max(min, value)));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
