import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import MediaRow from "../../../components/design/MediaRow";
import { api } from "../../../services/apis/api";
import { formatHoursMinutes, formatNumber } from "../../../services/format";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import { getImage } from "../../../services/tools";
import { useTopOrder } from "../TopOrder";
import { RankEvolution, usePreviousRanks } from "../RankEvolution";
import TopsPage from "../TopsPage";
import s from "../TopsPage.module.css";

export default function Albums() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const [order, setOrder] = useTopOrder();
  const { items, hasMore, loading, onNext } = useInfiniteScroll(
    interval,
    (start, end, nb, offset) =>
      api.getBestAlbums(start, end, nb, offset, order),
    undefined,
    order,
    false,
  );
  const ranks = usePreviousRanks(
    "albums",
    interval,
    order === "desc" ? items.map((item) => item.album.id) : [],
  );
  const first = items[0];

  return (
    <TopsPage
      title={t("tops.albums.title")}
      summary={
        first &&
        t("tops.plays_time", {
          plays: formatNumber(first.total_count),
          count: first.total_count,
          time: formatHoursMinutes(first.total_duration_ms),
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
        // Compilations are credited to their own artists
        const artists =
          item.album_artists.length > 0 &&
          !(
            item.album_artists.length === 1 &&
            item.album_artists[0]?.name === "Various Artists"
          )
            ? item.album_artists
            : [item.artist];
        const year = item.album.release_date?.slice(0, 4);
        return (
          <li key={item.album.id}>
            <MediaRow
              large
              rank={index + 1}
              to={`/album/${item.album.id}`}
              image={getImage(item.album)}
              title={item.album.name}
              subtitle={[artists.map((a) => a.name).join(", "), year]
                .filter(Boolean)
                .join(" · ")}
              aside={
                  <>
                    <span className={s.count}>{formatNumber(item.count)}</span>
                    {order === "desc" && (
                      <RankEvolution
                        rank={index + 1}
                        previous={ranks[item.album.id]}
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
