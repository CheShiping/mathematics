import type { CSSProperties } from "react";

type Pt = [number, number];

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number) {
  const mt = 1 - t;
  const x =
    mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
  const y =
    mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
  const dx =
    3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy =
    3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

interface Leaflet {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  deg: number;
  color: string;
  opacity: number;
}

function buildLeaflets(
  seg: [Pt, Pt, Pt, Pt],
  count: number,
  tStart: number,
  tEnd: number,
  lenStart: number,
  lenEnd: number,
  spread: number,
  offset: number
): Leaflet[] {
  const leaves: Leaflet[] = [];
  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0 : i / (count - 1);
    const t = tStart + (tEnd - tStart) * f;
    const p = cubicAt(seg[0], seg[1], seg[2], seg[3], t);
    const len = lenStart + (lenEnd - lenStart) * f;
    const side = (i + offset) % 2 === 0 ? 1 : -1;
    const deg = p.angle + side * spread;
    const rad = (deg * Math.PI) / 180;
    const cx = p.x + Math.cos(rad) * len * 0.55;
    const cy = p.y + Math.sin(rad) * len * 0.55;
    leaves.push({
      cx,
      cy,
      rx: len / 2,
      ry: Math.max(4.5, len * 0.23),
      deg,
      color: i % 3 === 0 ? "var(--atlas-veil)" : "var(--atlas-wash)",
      opacity: 0.34 + ((i * 7) % 5) * 0.12,
    });
  }
  return leaves;
}

const SEG_A: [Pt, Pt, Pt, Pt] = [
  [70, 500],
  [140, 380],
  [225, 268],
  [332, 152],
];
const SEG_B: [Pt, Pt, Pt, Pt] = [
  [332, 152],
  [374, 104],
  [422, 58],
  [492, 30],
];

const LEAVES_A = buildLeaflets(SEG_A, 11, 0.08, 0.93, 76, 34, 56, 0);
const LEAVES_B = buildLeaflets(SEG_B, 7, 0.14, 0.9, 38, 16, 50, 1);
const SPORES: Array<{ cx: number; cy: number; r: number; o: number }> = [
  { cx: 132, cy: 318, r: 3.2, o: 0.5 },
  { cx: 196, cy: 330, r: 2.4, o: 0.4 },
  { cx: 244, cy: 214, r: 3.6, o: 0.45 },
  { cx: 300, cy: 236, r: 2.2, o: 0.35 },
  { cx: 360, cy: 122, r: 3, o: 0.5 },
  { cx: 410, cy: 140, r: 2, o: 0.35 },
  { cx: 452, cy: 84, r: 2.6, o: 0.45 },
  { cx: 110, cy: 420, r: 2.2, o: 0.35 },
];

/** 原创蓝晒风格枝状标本（数字习作，非馆藏描摹） */
export function CyanotypeBranch({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 520 520"
      fill="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path
        d="M70 500 C140 380 225 268 332 152"
        stroke="var(--atlas-veil)"
        strokeWidth="3.4"
        strokeLinecap="round"
        opacity="0.86"
      />
      <path
        d="M332 152 C374 104 422 58 492 30"
        stroke="var(--atlas-veil)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.78"
      />
      {LEAVES_A.map((l, i) => (
        <ellipse
          key={`a-${i}`}
          cx={l.cx}
          cy={l.cy}
          rx={l.rx}
          ry={l.ry}
          fill={l.color}
          opacity={l.opacity}
          transform={`rotate(${l.deg} ${l.cx} ${l.cy})`}
        />
      ))}
      {LEAVES_B.map((l, i) => (
        <ellipse
          key={`b-${i}`}
          cx={l.cx}
          cy={l.cy}
          rx={l.rx}
          ry={l.ry}
          fill={l.color}
          opacity={l.opacity}
          transform={`rotate(${l.deg} ${l.cx} ${l.cy})`}
        />
      ))}
      {SPORES.map((s, i) => (
        <circle key={`s-${i}`} cx={s.cx} cy={s.cy} r={s.r} fill="var(--atlas-veil)" opacity={s.o} />
      ))}
      <circle cx="492" cy="30" r="4" fill="var(--atlas-veil)" opacity="0.7" />
    </svg>
  );
}

/** 小型叶标，用于页眉与空状态 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <path
        d="M8 33 C14 25 20 18 29 9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <ellipse cx="16" cy="23" rx="6.4" ry="2.4" fill="currentColor" opacity="0.75" transform="rotate(-48 16 23)" />
      <ellipse cx="24" cy="26" rx="6.4" ry="2.4" fill="currentColor" opacity="0.5" transform="rotate(20 24 26)" />
      <ellipse cx="27" cy="14" rx="6" ry="2.2" fill="currentColor" opacity="0.85" transform="rotate(-40 27 14)" />
      <ellipse cx="14" cy="15" rx="4.6" ry="1.9" fill="currentColor" opacity="0.45" transform="rotate(28 14 15)" />
      <circle cx="31" cy="8" r="1.6" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

/** 纸面角落的细枝装饰（浅色，不干扰文字） */
export function CornerSprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" fill="none" aria-hidden="true" className={className}>
      <path
        d="M14 148 C40 118 66 92 104 54"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
      <ellipse cx="48" cy="106" rx="14" ry="5" fill="currentColor" opacity="0.28" transform="rotate(-52 48 106)" />
      <ellipse cx="70" cy="112" rx="13" ry="4.6" fill="currentColor" opacity="0.2" transform="rotate(16 70 112)" />
      <ellipse cx="84" cy="74" rx="12" ry="4.4" fill="currentColor" opacity="0.3" transform="rotate(-46 84 74)" />
      <ellipse cx="106" cy="82" rx="11" ry="4" fill="currentColor" opacity="0.2" transform="rotate(12 106 82)" />
      <circle cx="112" cy="48" r="2.4" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
