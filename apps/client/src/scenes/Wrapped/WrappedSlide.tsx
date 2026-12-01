import clsx from "clsx";
import { ReactNode } from "react";

import Text from "../../components/Text";

import s from "./index.module.css";

interface WrappedSlideProps {
  kicker: string;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export default function WrappedSlide({
  kicker,
  title,
  children,
  className,
}: WrappedSlideProps) {
  return (
    <section className={clsx(s.slide, className)}>
      <Text element="div" size="normal" className={s.kicker}>
        {kicker}
      </Text>
      {title && (
        <Text element="h2" size="pagetitle" className={s.slidetitle}>
          {title}
        </Text>
      )}
      {children}
    </section>
  );
}

interface WrappedStatProps {
  value: ReactNode;
  label: ReactNode;
}

export function WrappedStat({ value, label }: WrappedStatProps) {
  return (
    <div className={s.stat}>
      <div className={s.statvalue}>{value}</div>
      <Text element="div" size="normal" className={s.statlabel}>
        {label}
      </Text>
    </div>
  );
}
