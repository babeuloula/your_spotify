import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { api } from "../../../services/apis/api";
import { useAPI } from "../../../services/hooks/hooks";
import {
  buildXYData,
  formatXAxisDateTooltip,
  formatDurationInUnit,
  formatListeningDuration,
  getDurationUnit,
  useFormatXAxis,
} from "../../../services/stats";
import { DateId } from "../../../services/types";
import Line from "../../charts/Line";
import ChartCard from "../../ChartCard";
import LoadingImplementedChart from "../LoadingImplementedChart";
import { ImplementedChartProps } from "../types";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import Tooltip from "../../Tooltip";

interface TimeListenedPerProps extends ImplementedChartProps {}

export default function TimeListenedPer({ className }: TimeListenedPerProps) {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(
    api.timePer,
    interval.start,
    interval.end,
    interval.timesplit,
  );

  const data = buildXYData(
    result?.map((r) => ({ _id: r._id as DateId, value: r.count })) ?? [],
    interval.start,
    interval.end,
  );

  const formatX = useFormatXAxis(data);
  const unit = getDurationUnit(Math.max(0, ...data.map((d) => d.y)));
  const formatY = (value: number) => formatDurationInUnit(value, unit);
  const tooltipValue = (_: any, value: any) =>
    t("charts.time_listened.tooltip", {
      duration: formatListeningDuration(value),
    });

  if (!result) {
    return (
      <LoadingImplementedChart
        title={t("charts.time_listened.title")}
        className={className}
      />
    );
  }

  if (result.length > 0 && result[0]?._id == null) {
    return null;
  }

  return (
    <ChartCard title={t("charts.time_listened.title")} className={className}>
      <Line
        data={data}
        startAtZero
        xFormat={formatX}
        yFormat={formatY}
        customTooltip={
          <Tooltip title={formatXAxisDateTooltip} value={tooltipValue} />
        }
      />
    </ChartCard>
  );
}
