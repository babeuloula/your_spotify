import clsx from "clsx";
import s from "./rankline.module.css";

export interface RankPoint {
  /** Axis label, empty for no label */
  label: string;
  /** null: not ranked in this bucket (gap) */
  rank: number | null;
}

interface RankLineProps {
  points: RankPoint[];
  /** Text next to the last point ("#1 since Sept.") */
  annotation?: string;
  summary: string;
  rankLabel: (rank: number) => string;
}

const WIDTH = 350;
const HEIGHT = 130;
const LEFT = 30;
const TOP = 10;
const BOTTOM = 106;

/**
 * Rank over time: rank 1 at the top, a neutral line and the current run of
 * the same rank in accent.
 */
export default function RankLine({
  points,
  annotation,
  summary,
  rankLabel,
}: RankLineProps) {
  const ranks = points.flatMap((p) => (p.rank === null ? [] : [p.rank]));
  const worst = Math.max(5, ...ranks);
  const step = points.length > 1 ? (WIDTH - 10 - LEFT) / (points.length - 1) : 0;
  const x = (index: number) => LEFT + index * step;
  const y = (rank: number) => TOP + ((rank - 1) / (worst - 1)) * (BOTTOM - TOP);

  // Segments without gap
  const segments: string[][] = [];
  let current: string[] = [];
  points.forEach((point, index) => {
    if (point.rank === null) {
      if (current.length > 0) {
        segments.push(current);
      }
      current = [];
      return;
    }
    current.push(`${x(index).toFixed(1)},${y(point.rank).toFixed(1)}`);
  });
  if (current.length > 0) {
    segments.push(current);
  }

  // Trailing run of the last rank, in accent
  const lastIndex = points.length - 1;
  const last = points[lastIndex]?.rank ?? null;
  const run: string[] = [];
  if (last !== null) {
    for (let i = lastIndex; i >= 0 && points[i]?.rank === last; i -= 1) {
      run.unshift(`${x(i).toFixed(1)},${y(last).toFixed(1)}`);
    }
  }

  return (
    <div className={s.root}>
      <svg
        className={s.svg}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={summary}
        preserveAspectRatio="none">
        <line
          className={s.top}
          x1={LEFT}
          x2={WIDTH - 4}
          y1={TOP}
          y2={TOP}
          strokeDasharray="2 4"
          vectorEffect="non-scaling-stroke"
        />
        {segments.map((segment) =>
          segment.length === 1 ? (
            <circle
              key={segment[0]}
              className={s.dot}
              cx={segment[0]!.split(",")[0]}
              cy={segment[0]!.split(",")[1]}
              r={2}
            />
          ) : (
            <polyline
              key={segment.join(" ")}
              className={s.line}
              points={segment.join(" ")}
              vectorEffect="non-scaling-stroke"
            />
          ),
        )}
        {run.length > 1 && (
          <polyline
            className={clsx(s.line, s.accent)}
            points={run.join(" ")}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      <span className={clsx("tn", s.ylabel)} style={{ top: 0 }}>
        {rankLabel(1)}
      </span>
      <span
        className={clsx("tn", s.ylabel)}
        style={{ top: `${(BOTTOM / HEIGHT) * 100}%` }}>
        {rankLabel(worst)}
      </span>
      {last !== null && (
        <>
          <span
            className={s.lastdot}
            style={{
              left: `${(x(lastIndex) / WIDTH) * 100}%`,
              top: `${(y(last) / HEIGHT) * 100}%`,
            }}
          />
          {annotation && (
            <span
              className={clsx("tn", s.annotation)}
              style={{ top: `calc(${(y(last) / HEIGHT) * 100}% + 10px)` }}>
              {annotation}
            </span>
          )}
        </>
      )}
      <div className={clsx("tn", s.axis)} aria-hidden="true">
        {points.map((point, index) =>
          point.label ? (
            <span
              key={point.label}
              style={{ left: `${(x(index) / WIDTH) * 100}%` }}>
              {point.label}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
