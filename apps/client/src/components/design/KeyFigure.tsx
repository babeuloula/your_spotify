import { ReactNode } from "react";
import clsx from "clsx";
import s from "./design.module.css";

interface KeyFigureProps {
  label: string;
  value: ReactNode;
  /** Under the value: evolution, comparison... */
  detail?: ReactNode;
  size?: "hero" | "large";
  className?: string;
}

export default function KeyFigure({
  label,
  value,
  detail,
  size = "large",
  className,
}: KeyFigureProps) {
  return (
    <div className={clsx(s.figure, className)}>
      <span className="cap">{label}</span>
      <span className={clsx("d", size === "hero" ? s.hero : s.large)}>
        {value}
      </span>
      {detail && <span className={clsx("tn", s.figuredetail)}>{detail}</span>}
    </div>
  );
}
