import { ReactNode, useId } from "react";
import { CaretRight } from "@phosphor-icons/react";
import clsx from "clsx";
import { Link } from "react-router-dom";
import s from "./design.module.css";

interface SectionProps {
  title: string;
  /** Link at the right of the title ("See all ›") */
  link?: { label: string; to: string };
  /** Text at the right of the title (unit, range...) */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** No side padding: the content spans the whole width (lists) */
  flush?: boolean;
}

/** Block of a page, separated by a hairline, with an Archivo heading */
export default function Section({
  title,
  link,
  aside,
  children,
  className,
  flush,
}: SectionProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={clsx(s.section, flush && s.flush, className)}>
      <div className={s.sectionhead}>
        <h2 id={id} className={clsx("d", s.heading)}>
          {title}
        </h2>
        {aside && <span className={s.aside}>{aside}</span>}
        {link && (
          <Link to={link.to} className={s.more}>
            {link.label}
            <CaretRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
