import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { api } from "../../services/apis/api";
import { Interval } from "../../services/intervals";
import { getLastPeriod } from "../../services/stats";
import s from "./TopsPage.module.css";

type RankType = "songs" | "artists" | "albums";

/**
 * Rank of the listed items over the previous period of the same length,
 * fetched as the list grows
 */
export function usePreviousRanks(
  type: RankType,
  interval: Interval,
  ids: string[],
) {
  const [ranks, setRanks] = useState<Record<string, number | null>>({});
  const startTime = interval.start.getTime();
  const endTime = interval.end.getTime();
  const previous = useMemo(
    () => getLastPeriod(new Date(startTime), new Date(endTime)),
    [startTime, endTime],
  );
  const missing = ids.filter((id) => !(id in ranks));
  const missingKey = missing.join(",");

  useEffect(() => {
    setRanks({});
  }, [type, startTime, endTime]);

  useEffect(() => {
    if (!missingKey) {
      return;
    }
    let cancelled = false;
    api
      .getRanks(type, previous.start, previous.end, missingKey.split(","))
      .then(({ data }) => {
        if (!cancelled) {
          setRanks((old) => ({ ...old, ...data }));
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [type, previous, missingKey]);

  return ranks;
}

interface RankEvolutionProps {
  rank: number;
  /** undefined: not loaded yet, null: not listened during the previous period */
  previous: number | null | undefined;
}

/** "▲ 2", "▼ 3", "=" or "new" under the count of a ranking row */
export function RankEvolution({ rank, previous }: RankEvolutionProps) {
  const { t } = useTranslation();
  if (previous === undefined) {
    return null;
  }
  if (previous === null) {
    return <span className={clsx(s.evolution, s.new)}>{t("tops.new")}</span>;
  }
  const gained = previous - rank;
  if (gained === 0) {
    return (
      <span className={s.evolution} aria-label={t("tops.same_rank")}>
        =
      </span>
    );
  }
  return (
    <span
      className={clsx(s.evolution, gained > 0 ? s.up : s.down)}
      aria-label={t(gained > 0 ? "tops.rank_up" : "tops.rank_down", {
        count: Math.abs(gained),
      })}>
      {gained > 0 ? "▲" : "▼"} {Math.abs(gained)}
    </span>
  );
}
