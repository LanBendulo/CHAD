"use client";

import { Minus, Plus } from "lucide-react";
import { memo, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { readNumber, wheelValues } from "@/logic/wheel";
import { IconButton } from "./button";

/** Row height in px. Matches the h-14 rows below. */
const ROW = 56;

type Props = {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  /** Whole numbers only, with the plain number keypad. */
  whole?: boolean;
  ridge: "left" | "right";
};

const Row = memo(function Row({ value, active }: { value: number; active: boolean }) {
  return (
    <div className={`wheel-row number flex h-14 snap-center items-center justify-center text-[min(var(--text-hero),32cqw)] font-bold ${active ? "text-ink" : "scale-[0.42] text-muted"}`}>
      {value}
    </div>
  );
});

/** Drag to spin, tap the number to type it, or use the buttons. */
export function GripWheel({ label, unit, value, onChange, min, max, step, whole, ridge }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** Where a button press is heading. Rows passed on the way there are not picks. */
  const heading = useRef<number | null>(null);
  const [extra, setExtra] = useState(value);
  const [typing, setTyping] = useState(false);
  const values = useMemo(() => wheelValues(min, max, step, extra), [min, max, step, extra]);
  const index = values.indexOf(value);

  // Sits on the right row at first, and again when a typed value adds a row.
  const latest = useRef(index);
  useLayoutEffect(() => { latest.current = index; }, [index]);
  useLayoutEffect(() => {
    heading.current = null;
    scroller.current!.scrollTop = latest.current * ROW;
  }, [values]);

  function scrolled() {
    const at = Math.min(values.length - 1, Math.max(0, Math.round(scroller.current!.scrollTop / ROW)));
    if (heading.current !== null) {
      if (at === heading.current) heading.current = null;
      return;
    }
    if (values[at] !== value) onChange(values[at]!);
  }

  function goTo(next: number) {
    const at = Math.min(values.length - 1, Math.max(0, next));
    if (at === index) return;
    heading.current = at;
    onChange(values[at]!);
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.current!.scrollTo({ top: at * ROW, behavior: smooth ? "smooth" : "auto" });
  }

  function type() {
    flushSync(() => setTyping(true));
    input.current!.focus({ preventScroll: true });
    input.current!.select();
  }

  function finishTyping() {
    const typed = readNumber(input.current!.value, min, max, !!whole);
    setTyping(false);
    if (typed === null || typed === value) return;
    setExtra(typed);
    onChange(typed);
    // A value already on the wheel adds no row, so move there directly.
    const at = values.indexOf(typed);
    if (at !== -1) {
      heading.current = null;
      scroller.current!.scrollTop = at * ROW;
    }
  }

  function keys(event: KeyboardEvent) {
    const move = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[event.key];
    if (move) goTo(index + move);
    else if (event.key === "Enter") type();
    else return;
    event.preventDefault();
  }

  return (
    <div>
      <div className="@container relative h-(--wheel) overflow-hidden rounded-panel border border-line bg-surface">
        <div className="absolute inset-x-5 top-1/2 h-14 -translate-y-1/2 rounded-pad bg-raised" />
        <div
          ref={scroller}
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={`${value} ${unit}`}
          className="no-scrollbar relative h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-panel mask-[linear-gradient(transparent,black_32%,black_68%,transparent)]"
          onScroll={scrolled}
          onPointerDown={() => { heading.current = null; }}
          onWheel={() => { heading.current = null; }}
          onKeyDown={keys}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const offset = Math.round((event.clientY - box.top - box.height / 2) / ROW);
            if (offset === 0) type();
            else goTo(index + offset);
          }}
        >
          <div className="relative py-[calc((var(--wheel)-2px-56px)/2)]">
            <div className={`ridges absolute inset-y-0 w-3 text-muted ${ridge === "left" ? "left-0" : "right-0"}`} />
            {values.map((v) => <Row key={v} value={v} active={v === value} />)}
          </div>
        </div>
        {typing && (
          <input
            ref={input}
            defaultValue={value}
            inputMode={whole ? "numeric" : "decimal"}
            enterKeyHint="done"
            aria-label={`${label}, type a number`}
            className="number absolute inset-x-5 top-1/2 h-14 -translate-y-1/2 rounded-pad bg-raised text-center text-[min(var(--text-hero),32cqw)] font-bold text-ink outline-none"
            onBlur={finishTyping}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          />
        )}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <IconButton label={`Less ${label.toLowerCase()}`} className="bg-raised" disabled={index <= 0} onClick={() => goTo(index - 1)}><Minus aria-hidden /></IconButton>
        <span className="text-body text-muted">{unit}</span>
        <IconButton label={`More ${label.toLowerCase()}`} className="bg-raised" disabled={index >= values.length - 1} onClick={() => goTo(index + 1)}><Plus aria-hidden /></IconButton>
      </div>
    </div>
  );
}
