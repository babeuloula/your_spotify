import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { api } from "../../../services/apis/api";
import { useAPI } from "../../../services/hooks/hooks";
import Bar from "../../charts/Bar";
import { ImplementedChartProps } from "../types";
import ChartCard from "../../ChartCard";
import LoadingImplementedChart from "../LoadingImplementedChart";
import {
  selectRawIntervalDetail,
  selectStatMeasurement,
} from "../../../services/redux/modules/user/selector";
import Tooltip from "../../Tooltip";
import { TitleFormatter } from "../../Tooltip/Tooltip";
import { DateFormatter } from "../../../services/date";
import { formatListeningDuration } from "../../../services/stats";

interface ListeningRepartitionProps extends ImplementedChartProps {}

const formatYAxis = (value: any) => `${value}%`;

const tooltipTitle: TitleFormatter<unknown[]> = ({ x }) =>
  DateFormatter.fromNumberToHour(x);

export default function ListeningRepartition({
  className,
}: ListeningRepartitionProps) {
  const { t } = useTranslation();
  const measurement = useSelector(selectStatMeasurement);
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(api.timePerHourOfDay, interval.start, interval.end);

  const total = result?.reduce((acc, curr) => acc + curr.count, 0) ?? 0;
  const data = Array.from(Array(24).keys()).map((i) => {
    const dataValue = result?.find((r) => r._id === i);
    if (!dataValue) {
      return { x: i, y: 0, count: 0 };
    }
    return {
      x: i,
      y: Math.floor((dataValue.count / total) * 1000) / 10,
      count: dataValue.count,
    };
  });

  const tooltipValue = (payload: any, value: any) => {
    if (measurement === "number") {
      return (
        <div>
          {t("charts.listening_repartition.share_of_day", { value })}
          <br />
          {t("charts.listening_repartition.songs_out_of", {
            count: payload.count,
            total,
          })}
        </div>
      );
    }
    return (
      <div>
        {t("charts.listening_repartition.share_of_day", { value })}
        <br />
        {t("charts.listening_repartition.duration_out_of", {
          value: formatListeningDuration(payload.count),
          total: formatListeningDuration(total),
        })}
      </div>
    );
  };

  if (!result) {
    return (
      <LoadingImplementedChart
        className={className}
        title={t("charts.listening_repartition.title")}
      />
    );
  }

  return (
    <ChartCard
      className={className}
      title={t("charts.listening_repartition.title")}>
      <Bar
        data={data}
        xFormat={DateFormatter.fromNumberToHour}
        yFormat={formatYAxis}
        customTooltip={<Tooltip title={tooltipTitle} value={tooltipValue} />}
      />
    </ChartCard>
  );
}
