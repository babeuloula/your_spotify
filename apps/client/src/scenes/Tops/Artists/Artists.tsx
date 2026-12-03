import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import MediaRow from "../../../components/design/MediaRow";
import FollowedArtistIcon from "../../../components/FollowedArtistIcon";
import { api } from "../../../services/apis/api";
import {
  formatHoursMinutes,
  formatNumber,
  formatPercent,
  percentOf,
} from "../../../services/format";
import { useFollowedArtists } from "../../../services/hooks/followedArtists";
import { useAPI } from "../../../services/hooks/hooks";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import { getImage } from "../../../services/tools";
import { Timesplit } from "../../../services/types";
import { useTopOrder } from "../TopOrder";
import { RankEvolution, usePreviousRanks } from "../RankEvolution";
import TopsPage from "../TopsPage";
import s from "../TopsPage.module.css";

// Width of the share bar of the first artist
const BAR_MAX = 48;

export default function Artists() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const [order, setOrder] = useTopOrder();
  const { items, hasMore, loading, onNext } = useInfiniteScroll(
    interval,
    (start, end, nb, offset) =>
      api.getBestArtists(start, end, nb, offset, order),
    undefined,
    order,
    false,
  );
  const ranks = usePreviousRanks(
    "artists",
    interval,
    order === "desc" ? items.map((item) => item.artist.id) : [],
  );
  const followed = useFollowedArtists(items.map((item) => item.artist.id));
  const different = useAPI(
    api.differentArtistsPer,
    interval.start,
    interval.end,
    Timesplit.all,
  );
  const time = useAPI(api.timePer, interval.start, interval.end, Timesplit.all);

  const maxShare = Math.max(
    1,
    ...items.map((item) => percentOf(item.duration_ms, item.total_duration_ms)),
  );

  return (
    <TopsPage
      title={t("tops.artists.title")}
      summary={
        different?.[0] &&
        time?.[0] &&
        t("tops.artists.summary", {
          artists: formatNumber(different[0].differents),
          count: different[0].differents,
          time: formatHoursMinutes(time[0].count),
        })
      }
      order={{ value: order, onChange: setOrder }}
      loading={loading}
      empty={
        items.length === 0 && <p className={s.empty}>{t("common.no_data")}</p>
      }
      hasMore={hasMore}
      onNext={onNext}>
      {items.map((item, index) => {
        const share = percentOf(item.duration_ms, item.total_duration_ms);
        return (
          <li key={item.artist.id}>
            <MediaRow
              large
              round
              rank={index + 1}
              to={`/artist/${item.artist.id}`}
              image={getImage(item.artist)}
              title={
                <>
                  {item.artist.name}
                  {followed.has(item.artist.id) && (
                    <>
                      {" "}
                      <FollowedArtistIcon />
                    </>
                  )}
                </>
              }
              subtitle={
                <span className={s.sharebar}>
                  <span
                    aria-hidden="true"
                    className={clsx(s.bar, index === 0 && s.barfirst)}
                    style={{ width: Math.max(2, (share / maxShare) * BAR_MAX) }}
                  />
                  <span className="tn tr">
                    {formatHoursMinutes(item.duration_ms)} ·{" "}
                    {formatPercent(share)}
                  </span>
                </span>
              }
              aside={
                  <>
                    <span className={s.count}>{formatNumber(item.count)}</span>
                    {order === "desc" && (
                      <RankEvolution
                        rank={index + 1}
                        previous={ranks[item.artist.id]}
                      />
                    )}
                  </>
                }
            />
          </li>
        );
      })}
    </TopsPage>
  );
}
