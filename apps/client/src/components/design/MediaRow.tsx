import { HTMLAttributes, ReactNode } from "react";
import clsx from "clsx";
import { Link } from "react-router-dom";
import s from "./design.module.css";

interface MediaRowProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Rank, "01" style, at the left */
  rank?: number;
  image?: string;
  /** Artists are round, covers square */
  round?: boolean;
  /** No cover column (genres...) */
  noCover?: boolean;
  title: ReactNode;
  /** Link of the title only: the row itself stays free for the selection */
  titleTo?: string;
  subtitle?: ReactNode;
  /** Right column: count, time, evolution... */
  aside?: ReactNode;
  /** After the right column (menu button...) */
  actions?: ReactNode;
  /** The whole row is a link */
  to?: string;
  highlighted?: boolean;
  /** 44 px cover (rankings) */
  large?: boolean;
}

/** Row of a list: cover, two lines of text, a figure at the right */
export default function MediaRow({
  rank,
  image,
  round,
  noCover,
  title,
  titleTo,
  subtitle,
  aside,
  actions,
  to,
  highlighted,
  large,
  className,
  ...other
}: MediaRowProps) {
  const content = (
    <>
      {rank !== undefined && (
        <span className={clsx("d", s.rank, rank > 3 && s.rankfar)}>
          {String(rank).padStart(2, "0")}
        </span>
      )}
      {!noCover && (
        <span
          aria-hidden="true"
          className={clsx(s.cover, round && s.round)}
          style={image ? { backgroundImage: `url("${image}")` } : undefined}
        />
      )}
      <span className={s.texts}>
        <span className={clsx("tr", s.rowtitle)}>
          {titleTo ? (
            <Link
              to={titleTo}
              className={s.titlelink}
              // The row handles the selection, not the title
              onClick={(ev) => ev.stopPropagation()}>
              {title}
            </Link>
          ) : (
            title
          )}
        </span>
        {subtitle && <span className={clsx("tr", s.rowsub)}>{subtitle}</span>}
      </span>
      {aside !== undefined && (
        <span className={clsx("tn", s.rowaside)}>{aside}</span>
      )}
      {actions && <span className={s.rowactions}>{actions}</span>}
    </>
  );
  const classes = clsx(
    s.row,
    rank !== undefined && s.withrank,
    noCover && s.nocover,
    actions !== undefined && s.withactions,
    highlighted && s.rowhighlighted,
    large && s.coverlarge,
    className,
  );
  if (to) {
    return (
      <Link to={to} className={clsx(classes, s.rowlink)} {...other}>
        {content}
      </Link>
    );
  }
  return (
    <div className={classes} {...other}>
      {content}
    </div>
  );
}
