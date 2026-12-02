import InfiniteScroll from "react-infinite-scroll-component";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { GridWrapper } from "../../../components/Grid";
import Header from "../../../components/Header";
import Loader from "../../../components/Loader";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import { useFollowedArtists } from "../../../services/hooks/followedArtists";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import Artist from "./Artist";
import ArtistHeader from "./Artist/ArtistHeader";
import s from "./index.module.css";
import { TopOrderToggle, useTopOrder } from "../TopOrder";

export default function Artists() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const [order, setOrder] = useTopOrder();
  const { items, hasMore, onNext } = useInfiniteScroll(
    interval,
    (start, end, nb, offset) =>
      api.getBestArtists(start, end, nb, offset, order),
    undefined,
    order,
  );
  const followed = useFollowedArtists(items.map((item) => item.artist.id));

  return (
    <div>
      <Header
        title={t("tops.artists.title")}
        subtitle={t(
          order === "asc"
            ? "tops.artists.subtitle_asc"
            : "tops.artists.subtitle",
        )}
      />
      <div className={s.content}>
        <TitleCard
          title={t("tops.artists.title")}
          noBorder
          right={<TopOrderToggle value={order} onChange={setOrder} />}>
          <InfiniteScroll
            next={onNext}
            hasMore={hasMore}
            dataLength={items.length}
            hasChildren={items.length > 0}
            loader={<Loader />}>
            <GridWrapper>
              <ArtistHeader />
              {items.map((item, rank) => (
                <Artist
                  key={item.artist.id}
                  rank={rank + 1}
                  artist={item.artist}
                  followed={followed.has(item.artist.id)}
                  count={item.count}
                  totalCount={item.total_count}
                  duration={item.duration_ms}
                  totalDuration={item.total_duration_ms}
                />
              ))}
            </GridWrapper>
          </InfiniteScroll>
        </TitleCard>
      </div>
    </div>
  );
}
