import type { ReactNode } from "react";

export type TukoPose = "idle" | "clinging" | "flexing" | "resting" | "celebrating" | "sleeping";

const SKIN = "var(--color-tuko)";
const SHADE = "var(--color-tuko-shade)";
const LINE = "var(--color-tuko-line)";
const BELLY = "var(--color-tuko-belly)";
const SPOT = "var(--color-tuko-spot)";
const EYE = "var(--color-tuko-eye)";
const SHINE = "var(--color-tuko-shine)";
const PUPIL = "var(--color-tuko-pupil)";

type Point = [number, number];

/** A tail that is thick at the body and thin at the tip, with bands. Built once from a curve. */
function tail(curve: [Point, Point, Point, Point][], from = 8.5, to = 2.6) {
  const steps = 14;
  const points = curve.flatMap(([a, b, c, d], part) =>
    Array.from({ length: steps + (part === curve.length - 1 ? 1 : 0) }, (_, i): Point => {
      const t = i / steps;
      const u = 1 - t;
      const at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
      return [at(0), at(1)];
    }),
  );
  const side = (i: number, sign: number): Point => {
    const [x0, y0] = points[Math.max(0, i - 1)]!;
    const [x1, y1] = points[Math.min(points.length - 1, i + 1)]!;
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const width = from + ((to - from) * i) / (points.length - 1);
    const [x, y] = points[i]!;
    return [x - (sign * width * (y1 - y0)) / length, y + (sign * width * (x1 - x0)) / length];
  };
  const text = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const left = points.map((_, i) => side(i, 1));
  const right = points.map((_, i) => side(i, -1)).reverse();
  const tip = points.at(-1)!;
  const bands = [0.42, 0.6, 0.77].map((share) => {
    const i = Math.round(share * (points.length - 1));
    return `M${text(side(i, 0.86))} L${text(side(i, -0.86))}`;
  });
  return { outline: `M${[...left, ...right].map(text).join(" L")} Z`, tip, tipSize: to, bands };
}

function Tail({ shape, origin, edge = SKIN }: { shape: ReturnType<typeof tail>; origin: string; edge?: string }) {
  return (
    <g className="tuko-tail" style={{ transformOrigin: origin }}>
      <path d={shape.outline} fill={SKIN} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
      <circle cx={shape.tip[0]} cy={shape.tip[1]} r={shape.tipSize} fill={SKIN} />
      {shape.bands.map((d) => <path key={d} d={d} stroke={SPOT} strokeWidth={3.2} strokeLinecap="round" />)}
    </g>
  );
}

const SIDE_TAIL = tail([[[68, 98], [90, 112], [116, 104], [112, 82]], [[112, 82], [109, 68], [94, 72], [98, 84]]]);
const HANGING_TAIL = tail([[[76, 94], [84, 118], [114, 122], [116, 100]], [[116, 100], [117, 86], [101, 86], [103, 98]]]);
const LEDGE_TAIL = tail([[[84, 100], [104, 102], [120, 88], [113, 70]], [[113, 70], [107, 58], [95, 65], [101, 75]]]);
const CURLED_TAIL = tail([[[98, 88], [118, 96], [112, 109], [94, 107]], [[94, 107], [84, 105], [76, 110], [64, 111]]]);

/** A wide gecko foot with four round toe pads. Toes point up at 0 degrees. */
function Pad({ x, y, turn = 0, size = 1 }: { x: number; y: number; turn?: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {[-72, -25, 25, 72].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M-2.2 0 L-2.2 -8 M2.2 0 L2.2 -8" stroke={SKIN} strokeWidth={2.4} />
          <circle cy={-9.6} r={4.5} fill={SKIN} stroke={LINE} strokeWidth={0.9} />
          <path d="M-2.3 -10.6 H2.3 M-2 -8.6 H2" stroke={BELLY} strokeWidth={1.2} strokeLinecap="round" />
        </g>
      ))}
      <circle r={6.2} fill={SKIN} />
    </g>
  );
}

function Limb({ d, width = 10 }: { d: string; width?: number }) {
  return <path d={d} fill="none" stroke={SKIN} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

function Body({ x = 60, y = 82, tilt = 0 }: { x?: number; y?: number; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <ellipse rx={24} ry={25} fill={SKIN} />
      <ellipse cy={5} rx={15} ry={17.5} fill={BELLY} />
      {/* The head's shadow */}
      <path d="M-20 -14 A24 25 0 0 1 20 -14 Q0 -4 -20 -14 Z" fill={SHADE} />
      <circle cx={-19.5} cy={2} r={2.6} fill={SPOT} />
      <circle cx={19.5} cy={-2} r={2.4} fill={SPOT} />
      <circle cx={19} cy={8} r={1.9} fill={SPOT} />
    </g>
  );
}

type Eyes = "open" | "half" | "closed" | "happy";

/** Amber with a tall pupil, set on the side of the head, as geckos have. */
function Eye({ side, eyes, look }: { side: -1 | 1; eyes: Eyes; look: number }) {
  if (eyes === "closed" || eyes === "happy") {
    const d = eyes === "closed" ? "M-8 0 Q0 6 8 0" : "M-8 3 Q0 -7 8 3";
    return <path transform={`translate(${side * 21} -4)`} d={d} fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />;
  }
  return (
    <g transform={`translate(${side * 21.5} -5)`}>
      <circle r={12.6} fill={LINE} />
      <circle r={11.2} fill={EYE} />
      <ellipse cx={look - side * 1.6} cy={0.4} rx={5.4} ry={9} fill={PUPIL} />
      <circle cx={look - side * 1.6 - 1.6} cy={-4} r={2.7} fill={SHINE} />
      <circle cx={look - side * 1.6 + 1.8} cy={4} r={1.3} fill={SHINE} />
      {eyes === "half"
        ? <path d="M-12.9 -1 A13 13 0 0 1 12.9 -1 Q0 -8 -12.9 -1 Z" fill={SKIN} stroke={LINE} strokeWidth={1.6} strokeLinejoin="round" />
        : <circle className="tuko-lid" r={12.8} fill={SKIN} />}
    </g>
  );
}

function Head({ x = 60, y = 42, tilt = 0, eyes = "open", mouth = "smile", look = 0 }: {
  x?: number; y?: number; tilt?: number; eyes?: Eyes; mouth?: "smile" | "open" | "small"; look?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      {/* Broad cheeks and a wide, low snout. */}
      <path d="M0 -25 C15 -25 24 -21 31 -11 C38 -1 34 11 25 17 C18 22 10 25 0 25 C-10 25 -18 22 -25 17 C-34 11 -38 -1 -31 -11 C-24 -21 -15 -25 0 -25 Z" fill={SKIN} />
      <path d="M-24 12 C-17 21 -9 25 0 25 C9 25 17 21 24 12 C15 16 8 17.5 0 17.5 C-8 17.5 -15 16 -24 12 Z" fill={BELLY} />
      <circle cy={-18.5} r={3.1} fill={SPOT} />
      <circle cx={-7.5} cy={-20} r={1.8} fill={SPOT} />
      <circle cx={8} cy={-19.5} r={2.1} fill={SPOT} />
      <circle cx={-2} cy={-11} r={1.7} fill={SPOT} />
      <circle cx={3.5} cy={-12.5} r={1.4} fill={SPOT} />
      <Eye side={-1} eyes={eyes} look={look} />
      <Eye side={1} eyes={eyes} look={look} />
      <ellipse cx={-3.6} cy={5.4} rx={1.3} ry={1} fill={LINE} />
      <ellipse cx={3.6} cy={5.4} rx={1.3} ry={1} fill={LINE} />
      {mouth === "open" ? (
        <>
          <path d="M-15 10.5 Q0 13.5 15 10.5 Q12 23 0 23 Q-12 23 -15 10.5 Z" fill={LINE} />
          <path d="M-8 19.5 Q0 14.5 8 19.5 Q4.5 23 0 23 Q-4.5 23 -8 19.5 Z" fill={SPOT} />
        </>
      ) : (
        <path d={mouth === "smile" ? "M-23 10.5 Q-20 14 -12 15.4 Q0 17.6 12 15.4 Q20 14 23 10.5" : "M-14 14 Q0 17.5 14 14"} fill="none" stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
      )}
    </g>
  );
}

const LEGS = (
  <>
    <Limb d="M50 98 L42 106" width={13} />
    <Limb d="M70 98 L78 106" width={13} />
    <Pad x={39} y={108} turn={-118} />
    <Pad x={81} y={108} turn={118} />
  </>
);

const POSES: Record<TukoPose, ReactNode> = {
  idle: (
    <>
      <Tail shape={SIDE_TAIL} origin="68px 98px" />
      {LEGS}
      <g className="tuko-breathe">
        <Body />
        <Limb d="M42 72 Q28 76 25 85" />
        <Limb d="M78 72 Q92 76 95 85" />
        <Pad x={24} y={87} turn={200} size={0.9} />
        <Pad x={96} y={87} turn={160} size={0.9} />
        <Head />
      </g>
    </>
  ),
  clinging: (
    <>
      <Tail shape={HANGING_TAIL} origin="76px 94px" />
      <Limb d="M60 96 Q42 110 25 105" width={12} />
      <Body x={70} y={80} tilt={8} />
      <Limb d="M56 68 Q40 78 25 73" />
      <Pad x={20} y={104} turn={-92} />
      <Pad x={20} y={72} turn={-88} />
      <Head x={74} y={40} tilt={7} look={-1.6} />
    </>
  ),
  flexing: (
    <>
      <Tail shape={SIDE_TAIL} origin="68px 98px" />
      {LEGS}
      <Body />
      <Limb d="M42 74 L16 76 L10 56" width={11} />
      <Limb d="M78 74 L104 76 L110 56" width={11} />
      <ellipse className="tuko-flex" style={{ transformOrigin: "25px 71px" }} cx={25} cy={70} rx={9.5} ry={7.5} fill={SKIN} />
      <ellipse className="tuko-flex" style={{ transformOrigin: "95px 71px" }} cx={95} cy={70} rx={9.5} ry={7.5} fill={SKIN} />
      <path d="M19 67 Q25 62.5 31 66 M89 66 Q95 62.5 101 67" fill="none" stroke={SHADE} strokeWidth={2} strokeLinecap="round" />
      <Pad x={9} y={52} turn={10} size={0.9} />
      <Pad x={111} y={52} turn={-10} size={0.9} />
      <Head eyes="happy" />
    </>
  ),
  resting: (
    <>
      <defs>
        {/* Cuts the body along the round top of the rest timer. */}
        <clipPath id="tuko-ledge"><path clipRule="evenodd" d="M-30 -20 H150 V340 H-30 Z M60 95 A110 110 0 0 0 60 315 A110 110 0 0 0 60 95 Z" /></clipPath>
      </defs>
      <g clipPath="url(#tuko-ledge)">
        <Tail shape={LEDGE_TAIL} origin="84px 100px" />
        <Body y={100} />
        <Limb d="M44 92 Q28 82 22 94" width={11} />
        <Limb d="M76 92 Q92 82 98 94" width={11} />
      </g>
      <Head y={73} tilt={-3} eyes="half" />
      <Pad x={21} y={98} turn={190} />
      <Pad x={99} y={98} turn={170} />
    </>
  ),
  celebrating: (
    <g className="tuko-jump">
      <Tail shape={SIDE_TAIL} origin="68px 98px" />
      {LEGS}
      <Limb d="M44 74 Q16 72 11 44" />
      <Limb d="M76 74 Q104 72 109 44" />
      <Body />
      <Pad x={10} y={40} turn={-12} />
      <Pad x={110} y={40} turn={12} />
      <Head eyes="happy" mouth="open" />
    </g>
  ),
  sleeping: (
    <>
      <g className="tuko-breathe">
        <ellipse cx={76} cy={91} rx={33} ry={21} fill={SKIN} />
        <circle cx={70} cy={77} r={2.8} fill={SPOT} />
        <circle cx={82} cy={77} r={2.2} fill={SPOT} />
        <circle cx={94} cy={82} r={2.7} fill={SPOT} />
        <circle cx={86} cy={86} r={1.8} fill={SPOT} />
      </g>
      <Tail shape={CURLED_TAIL} origin="98px 88px" edge={SHADE} />
      <circle cx={96} cy={88} r={10} fill={SKIN} />
      <Limb d="M62 100 L58 107" width={11} />
      <Pad x={56} y={108} turn={-90} size={0.9} />
      <Head x={38} y={88} tilt={-4} eyes="closed" mouth="small" />
    </>
  ),
};

/** The mascot. Decorative, so screen readers skip it. */
export function Tuko({ pose, className }: { pose: TukoPose; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={`tuko overflow-visible ${className ?? ""}`} aria-hidden="true" focusable="false" data-tuko={pose}>
      {POSES[pose]}
    </svg>
  );
}
