type SegmentProps = { name: string; label: string; value: number; max: number; notches?: boolean };

function Segment({ name, label, value, max, notches }: SegmentProps) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  const text = <span className="absolute top-3 left-1/2 -translate-x-1/2 rotate-180 text-caption font-semibold whitespace-nowrap [writing-mode:vertical-rl]">{label}</span>;
  const marks = notches && [1, 2].map((third) => <span key={third} className="absolute inset-x-0 h-[3px] bg-bg" style={{ top: `calc(${(third / 3) * 100}% - 1.5px)` }} />);
  return (
    <div
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={label}
      className="relative flex-1 overflow-hidden rounded-r-pad border border-l-0 border-line bg-raised text-ink"
    >
      <div className="ridges absolute inset-y-0 right-0 w-[7px] text-line" />
      {marks}
      {text}
      {/* The same label again in the filled part, so it stays readable on both. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-brand text-on-fill transition-[clip-path] duration-[350ms]"
        style={{ clipPath: `inset(${(1 - share) * 100}% 0 0 0)` }}
      >
        <div className="ridges absolute inset-y-0 right-0 w-[7px] opacity-35" />
        {marks}
        {text}
      </div>
    </div>
  );
}

/** The day at a glance. Meals count as logged or not; how much was eaten never changes the bar. */
export function GripBar({ meals, foodDone, training }: { meals: number; foodDone: boolean; training: SegmentProps }) {
  return (
    <div className="fixed top-[calc(var(--safe-top)+8px)] bottom-[calc(var(--tabbar)+var(--tabbar-bottom)+16px)] left-0 z-10 flex w-7 flex-col gap-1">
      <Segment notches name="Meals logged" label={foodDone ? "Food done" : `Meals ${meals} of 3`} value={foodDone ? 3 : meals} max={3} />
      <Segment {...training} />
    </div>
  );
}
