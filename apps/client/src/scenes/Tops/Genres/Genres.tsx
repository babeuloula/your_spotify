import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import MediaRow from "../../../components/design/MediaRow";
import { api } from "../../../services/apis/api";
import { formatHoursMinutes, formatNumber } from "../../../services/format";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import TopsPage from "../TopsPage";
import s from "../TopsPage.module.css";

// Artists shown under a genre
const GENRE_ARTISTS = 3;

export default function Genres() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const { items, hasMore, loading, onNext } = useInfiniteScroll(
    interval,
    api.getBestGenres,
    undefined,
    undefined,
    false,
  );
  const first = items[0];

  return (
    <TopsPage
      title={t("tops.genres.title")}
      summary={
        first &&
        t("tops.plays_time", {
          plays: formatNumber(first.total_count),
          count: first.total_count,
          time: formatHoursMinutes(first.total_duration_ms),
        })
      }
      notice={t("tops.genres.notice")}
      loading={loading}
      empty={
        items.length === 0 && <p className={s.empty}>{t("common.no_data")}</p>
      }
      hasMore={hasMore}
      onNext={onNext}>
      {items.map((item, index) => (
        <li key={item.genre}>
          <MediaRow
            noCover
            rank={index + 1}
            title={item.genre}
            subtitle={item.artists
              .slice(0, GENRE_ARTISTS)
              .map((artist) => artist.name)
              .join(", ")}
            aside={
              <>
                <span className={s.count}>{formatNumber(item.count)}</span>
                {formatHoursMinutes(item.duration_ms)}
              </>
            }
          />
        </li>
      ))}
    </TopsPage>
  );
}
