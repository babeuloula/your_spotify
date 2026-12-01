import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import ChartCard from "../../../components/ChartCard";
import Line from "../../../components/charts/Line";
import LoadingImplementedChart from "../../../components/ImplementedCharts/LoadingImplementedChart";
import Text from "../../../components/Text";
import Tooltip from "../../../components/Tooltip";
import { api } from "../../../services/apis/api";
import { useAPI } from "../../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import {
  buildXYDataObjSpread,
  formatListeningDuration,
  formatXAxisDateTooltip,
  useFormatXAxis,
} from "../../../services/stats";
import { DateId, Timesplit } from "../../../services/types";

interface ArtistRankTimelineProps {
  artistId: string;
  className?: string;
}

export default function ArtistRankTimeline({
  artistId,
  className,
}: ArtistRankTimelineProps) {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(
    api.getArtistRankTimeline,
    artistId,
    interval.start,
    interval.end,
    interval.timesplit,
  );

  const built = buildXYDataObjSpread(
    result
      ?.filter((r) => r._id !== null)
      .map((r) => ({ ...r, _id: r._id as DateId })) ?? [],
    [],
    interval.start,
    interval.end,
  );
  // Periods without listening of the artist have no rank: they are left as
  // gaps in the line
  const data = built.map((d) => ({
    x: d.x,
    dateWithPrecision: d.dateWithPrecision,
    y: (d.rank as number | undefined) ?? null,
    artists: d.artists as number | undefined,
    count: d.count as number | undefined,
    duration: d.duration as number | undefined,
  }));

  const formatX = useFormatXAxis(data);
  const tooltipValue = (payload: (typeof data)[number]) => {
    if (payload.y === null || payload.artists === undefined) {
      return t("artist.rank_timeline.not_ranked");
    }
    return (
      <div>
        {t("artist.rank_timeline.rank", {
          rank: payload.y,
          total: payload.artists,
        })}
        <br />
        {t("artist.rank_timeline.songs", { count: payload.count ?? 0 })}
        {" · "}
        {formatListeningDuration(payload.duration ?? 0)}
      </div>
    );
  };

  const title = t("artist.rank_timeline.title");

  if (interval.timesplit === Timesplit.all) {
    return null;
  }

  if (!result) {
    return <LoadingImplementedChart title={title} className={className} />;
  }

  if (data.length === 0) {
    return (
      <ChartCard title={title}>
        <Text size="normal">{t("artist.rank_timeline.empty")}</Text>
      </ChartCard>
    );
  }

  return (
    <ChartCard title={title} className={className}>
      <Line
        data={data}
        rankAxis
        showGaps
        xFormat={formatX}
        yFormat={(value: number) => `#${value}`}
        customTooltip={
          <Tooltip<typeof data>
            title={formatXAxisDateTooltip}
            value={tooltipValue}
          />
        }
      />
    </ChartCard>
  );
}
