import { ReactNode } from "react";
import clsx from "clsx";
import { Link } from "react-router-dom";
import s from "./design.module.css";

interface MediaRowProps {
  /** Rank, "01" style, at the left */
  rank?: number;
  image?: string;
  /** Artists are round, covers square */
  round?: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right column: count, time, evolution... */
  aside?: ReactNode;
  to?: string;
  highlighted?: boolean;
  className?: string;
}

/** Row of a list: cover, two lines of text, a figure at the right */
export default function MediaRow({
  rank,
  image,
  round,
  title,
  subtitle,
  aside,
  to,
  highlighted,
  className,
}: MediaRowProps) {
  const content = (
    <>
      {rank !== undefined && (
        <span className={clsx("d", s.rank, rank > 3 && s.rankfar)}>
          {String(rank).padStart(2, "0")}
        </span>
      )}
      <span
        aria-hidden="true"
        className={clsx(s.cover, round && s.round)}
        style={image ? { backgroundImage: `url("${image}")` } : undefined}
      />
      <span className={s.texts}>
        <span className={clsx("tr", s.rowtitle)}>{title}</span>
        {subtitle && <span className={clsx("tr", s.rowsub)}>{subtitle}</span>}
      </span>
      {aside !== undefined && (
        <span className={clsx("tn", s.rowaside)}>{aside}</span>
      )}
    </>
  );
  const className_ = clsx(
    s.row,
    rank !== undefined && s.withrank,
    highlighted && s.rowhighlighted,
    className,
  );
  if (to) {
    return (
      <Link to={to} className={clsx(className_, s.rowlink)}>
        {content}
      </Link>
    );
  }
  return <div className={className_}>{content}</div>;
}
