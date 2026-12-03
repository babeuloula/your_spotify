import clsx from "clsx";
import { formatPercent } from "../../services/format";
import s from "./design.module.css";

interface DeltaProps {
  /** Signed percentage */
  value: number;
  className?: string;
}

/** Evolution: always an arrow and a color, never the color alone */
export default function Delta({ value, className }: DeltaProps) {
  if (value === 0) {
    return <span className={clsx("tn", s.delta, s.flat, className)}>
        = {formatPercent(0)}
      </span>;
  }
  const up = value > 0;
  return (
    <span className={clsx("tn", s.delta, up ? s.up : s.down, className)}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d={up ? "M5 1l4 7H1z" : "M5 9L1 2h8z"} fill="currentColor" />
      </svg>
      {formatPercent(Math.abs(value))}
    </span>
  );
}
