import { useTranslation } from "react-i18next";
import ChartCard from "../../../components/ChartCard";
import Bar from "../../../components/charts/Bar";
import Tooltip from "../../../components/Tooltip";

import { ArtistStatsResponse } from "../../../services/apis/api";
import { formatListeningDuration } from "../../../services/stats";

interface DayRepartitionProps {
  stats: ArtistStatsResponse["dayRepartition"];
  className?: string;
}

export default function DayRepartition({
  stats,
  className,
}: DayRepartitionProps) {
  const { t } = useTranslation();
  const total = stats.reduce((acc, curr) => acc + curr.count, 0);
  const totalDuration = stats.reduce((acc, curr) => acc + curr.duration, 0);
  const data = Array.from(Array(24).keys()).map((idx) => {
    const stat = stats.find((st) => st._id === idx);

    return {
      x: idx,
      y: stat ? Math.floor((stat.count / total) * 1000) / 10 : 0,
      count: stat?.count ?? 0,
      duration: stat?.duration ?? 0,
    };
  });

  const tooltipTitle = ({ x }: any) =>
    t("artist.day_repartition.hour", { hour: x });
  const tooltipValue = (payload: any, value: any) => (
    <div>
      {t("artist.day_repartition.percent", { value })}
      <br />
      {t("artist.day_repartition.songs", { count: payload.count, total })}
      <br />
      {t("artist.day_repartition.duration", {
        value: formatListeningDuration(payload.duration ?? 0),
        total: formatListeningDuration(totalDuration),
      })}
      <br />
    </div>
  );

  return (
    <ChartCard
      title={t("artist.day_repartition.title")}
      className={className}>
      <Bar
        data={data}
        customTooltip={
          <Tooltip<typeof data> title={tooltipTitle} value={tooltipValue} />
        }
      />
    </ChartCard>
  );
}
