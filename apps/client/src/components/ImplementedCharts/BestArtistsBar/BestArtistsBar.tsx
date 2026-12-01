import { PureComponent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Tooltip as MuiTooltip } from "@mui/material";
import { Link } from "react-router-dom";
import { api, DEFAULT_ITEMS_TO_LOAD } from "../../../services/apis/api";
import { useAPI, useResizeDebounce } from "../../../services/hooks/hooks";
import Bar from "../../charts/Bar";
import { ImplementedChartProps } from "../types";
import { Artist } from "../../../services/types";
import ChartCard from "../../ChartCard";
import { getAtLeastImage } from "../../../services/tools";
import LoadingImplementedChart from "../LoadingImplementedChart";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import Tooltip from "../../Tooltip";
import { TitleFormatter } from "../../Tooltip/Tooltip";

interface BestArtistsBarProps extends ImplementedChartProps {}

const svgImgSize = 32;
class ImageAxisTick extends PureComponent<{
  x: number;
  y: number;
  payload: { index: number };
  artists: Artist[];
}> {
  render() {
    const { x, y, payload, artists } = this.props;

    const artist = artists[payload.index];

    if (!artist) {
      return null;
    }

    return (
      <Link to={`/artist/${artist.id}`}>
        <MuiTooltip title={artist.name}>
          <g transform={`translate(${x - svgImgSize / 2},${y})`}>
            <clipPath id="yoyo">
              <circle
                r={svgImgSize / 2}
                cx={svgImgSize / 2}
                cy={svgImgSize / 2}
              />
            </clipPath>
            <image
              width={svgImgSize}
              height={svgImgSize}
              href={getAtLeastImage(artist.images, svgImgSize)}
              clipPath="url(#yoyo)"
            />
          </g>
        </MuiTooltip>
      </Link>
    );
  }
}

export default function BestArtistsBar({ className }: BestArtistsBarProps) {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const ref = useRef<HTMLDivElement>(null);
  const [displayNb, setDisplayNb] = useState(10);
  const result = useAPI(
    api.getBestArtists,
    interval.start,
    interval.end,
    DEFAULT_ITEMS_TO_LOAD,
    0,
  );

  const compute = (width: number) => {
    setDisplayNb(Math.floor((width || 500) / 50));
  };

  useResizeDebounce(compute, ref);

  const data =
    result?.slice(0, displayNb).map((r, k) => ({ x: k, y: r.count })) ?? [];

  const tooltipValue = (payload: any) => {
    const dataValue = result?.[payload.x];
    if (!dataValue) {
      return "";
    }
    return t("charts.best_artists_bar.tooltip", {
      name: dataValue.artist.name,
      count: dataValue.count,
    });
  };

  const tooltipTitle: TitleFormatter<unknown[]> = ({ x }) =>
    t("charts.best_artists_bar.rank", { rank: x + 1 });

  if (!result) {
    return (
      <LoadingImplementedChart
        title={t("charts.best_artists_bar.title")}
        className={className}
      />
    );
  }

  return (
    <ChartCard
      ref={ref}
      title={t("charts.best_artists_bar.title")}
      className={className}>
      <Bar
        data={data}
        customTooltip={<Tooltip title={tooltipTitle} value={tooltipValue} />}
        // @ts-expect-error this is fine
        customXTick={<ImageAxisTick artists={result.map((r) => r.artist)} />}
      />
    </ChartCard>
  );
}
