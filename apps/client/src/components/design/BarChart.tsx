import { ReactNode } from "react";
import clsx from "clsx";
import s from "./design.module.css";

export interface Bar {
  value: number;
  /** Axis label, empty to leave the slot blank */
  label?: string;
  /** Hover text */
  title?: string;
  /** Previous period, comparison... (light grey) */
  muted?: boolean;
}

interface BarChartProps {
  bars: Bar[];
  /** Bar to read first, in the accent color */
  highlight?: number;
  /** Text next to the highlighted bar, at the top of the chart */
  annotation?: ReactNode;
  /** Average: dashed line with its label */
  average?: { value: number; label: string };
  height: number;
  gap?: number;
  /** Text summary for screen readers */
  summary: string;
  className?: string;
}

/**
 * Bars of the design: one neutral series, the accent for the value to read,
 * no grid, a dashed average line and direct annotations.
 */
export default function BarChart({
  bars,
  highlight,
  annotation,
  average,
  height,
  gap = 2,
  summary,
  className,
}: BarChartProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  // Room left at the top for the annotation
  const plot = annotation ? height - 24 : height;
  const highlightLeft =
    highlight !== undefined ? ((highlight + 0.5) / bars.length) * 100 : 0;

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={summary}
        className={s.chart}
        style={{ height, gap }}>
        {annotation && highlight !== undefined && (
          <span
            className={clsx("tn", s.annotation)}
            style={
              highlightLeft > 60
                ? { right: `${100 - highlightLeft}%` }
                : { left: `${Math.max(0, highlightLeft - 2)}%` }
            }>
            {annotation}
          </span>
        )}
        {average && average.value > 0 && (
          <>
            <span
              className={s.average}
              style={{ bottom: (average.value / max) * plot }}
            />
            <span
              className={clsx("tn", s.averagelabel)}
              style={{ bottom: (average.value / max) * plot + 2 }}>
              {average.label}
            </span>
          </>
        )}
        {bars.map((bar, index) => (
          <span
            // Bars never move: the index is their identity
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            title={bar.title}
            className={clsx(
              s.bar,
              index === highlight && s.barhighlight,
              bar.muted && s.barmuted,
            )}
            style={{
              height: Math.max(bar.value > 0 ? 2 : 0, (bar.value / max) * plot),
            }}
          />
        ))}
      </div>
      <div className={clsx("tn", s.axis)} style={{ gap }} aria-hidden="true">
        {bars.map((bar, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{bar.label ?? ""}</span>
        ))}
      </div>
    </div>
  );
}
