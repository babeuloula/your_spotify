import clsx from "clsx";
import s from "./detailLoading.module.css";

/** Skeleton of a detail page */
export function DetailLoading({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <span className={clsx("sk", s.hero)} />
      <div className={s.lines}>
        <span className={clsx("sk", s.cap)} />
        <span className={clsx("sk", s.title)} />
        <span className={clsx("sk", s.line)} />
      </div>
    </div>
  );
}

export function DetailNotFound({ text }: { text: string }) {
  return <p className={s.notfound}>{text}</p>;
}
