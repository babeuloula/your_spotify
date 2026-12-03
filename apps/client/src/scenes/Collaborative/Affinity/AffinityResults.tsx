import { ReactNode } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import MediaRow from "../../../components/design/MediaRow";
import Header from "../../../components/Header";
import { formatPeriodRange } from "../../../services/date";
import { useOldestListenedAtFromUsers } from "../../../services/intervals";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { compact } from "../../../services/tools";
import { AFFINITY_PREFIX } from "./types";
import s from "./results.module.css";

export interface AffinityItem {
  key: string;
  image: string;
  round?: boolean;
  title: string;
  to: string;
  subtitle?: string;
  /** Share of each user, by user id */
  shares: Record<string, number>;
}

/** Users and period of the affinity in the URL */
export function useAffinityQuery() {
  const user = useSelector(selectUser);
  const [query] = useSearchParams();
  const ids = query.get("ids")?.split(",").filter(Boolean) ?? [];
  const { interval } = useOldestListenedAtFromUsers(ids, AFFINITY_PREFIX);
  return {
    ids,
    realIds: compact([user?._id, ...ids]),
    start: interval.start,
    end: interval.end,
  };
}

interface AffinityResultsProps {
  title: string;
  mode: string;
  items: AffinityItem[] | null;
  realIds: string[];
  start: Date;
  end: Date;
  actions?: ReactNode;
}

export default function AffinityResults({
  title,
  mode,
  items,
  realIds,
  start,
  end,
  actions,
}: AffinityResultsProps) {
  const { t } = useTranslation();
  const accounts = useSelector(selectAccounts);
  const name = (id: string) =>
    accounts.find((account) => account.id === id)?.username ?? "";

  return (
    <div>
      <Header title={title} hideInterval />
      <div className={s.summary}>
        <span className={clsx("tn", s.summarytext)}>
          {t("affinity.results.subtitle", {
            users: realIds.map(name).join(", "),
            mode: t(`affinity.modes.${mode}`),
            interval: formatPeriodRange(start, end),
          })}
        </span>
        {actions}
      </div>
      {!items && (
        <div className={s.loading} aria-busy="true" aria-label={t("affinity.loading")}>
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className={clsx("sk", s.skrow)} />
          ))}
        </div>
      )}
      {items && (
        <ol className={s.list}>
          {items.map((item, index) => {
            // The user who enjoys it the most
            const best = realIds.reduce<string | undefined>(
              (acc, id) =>
                acc === undefined || (item.shares[id] ?? 0) > (item.shares[acc] ?? 0)
                  ? id
                  : acc,
              undefined,
            );
            return (
              <li key={item.key}>
                <MediaRow
                  large
                  rank={index + 1}
                  round={item.round}
                  image={item.image}
                  to={item.to}
                  title={item.title}
                  subtitle={item.subtitle}
                  aside={
                    best && (
                      <span className={s.enjoyed}>
                        <span className="cap">
                          {t("affinity.results.favourite_of")}
                        </span>
                        <strong className="tr">{name(best)}</strong>
                      </span>
                    )
                  }
                />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
