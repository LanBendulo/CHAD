type Rest = { startedAt: number; endsAt: number };

/**
 * Whole seconds left, worked out from timestamps so a locked phone can't make it drift.
 * The screen's clock can lag the tap that started the rest, so `now` never counts as earlier than the start.
 */
export function secondsLeft(rest: Rest, now: number): number {
  return Math.max(0, Math.ceil((rest.endsAt - Math.max(now, rest.startedAt)) / 1000));
}

/** Share of the rest still to go, from 1 down to 0. */
export function shareLeft(rest: Rest, now: number): number {
  const length = rest.endsAt - rest.startedAt;
  return length <= 0 ? 0 : Math.min(1, Math.max(0, (rest.endsAt - now) / length));
}

/** Moves the end of the rest. It never ends before now. */
export function adjustRest(rest: Rest, seconds: number, now: number): Rest {
  return { ...rest, endsAt: Math.max(now, rest.endsAt + seconds * 1000) };
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  const rest = String(s % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}
