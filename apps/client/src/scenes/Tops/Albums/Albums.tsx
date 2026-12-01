import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import InfiniteScroll from "react-infinite-scroll-component";
import Header from "../../../components/Header";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import Loader from "../../../components/Loader";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import { GridWrapper } from "../../../components/Grid";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import AlbumHeader from "./Album/AlbumHeader";
import Album from "./Album";
import s from "./index.module.css";

export default function Albums() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const { items, hasMore, onNext } = useInfiniteScroll(
    interval,
    api.getBestAlbums,
  );

  return (
    <div>
      <Header
        title={t("tops.albums.title")}
        subtitle={t("tops.albums.subtitle")}
      />
      <div className={s.content}>
        <TitleCard title={t("tops.albums.title")} noBorder>
          <InfiniteScroll
            next={onNext}
            hasMore={hasMore}
            dataLength={items.length}
            hasChildren={items.length > 0}
            loader={<Loader />}>
            <GridWrapper>
              <AlbumHeader />
              {items.map((item, rank) => (
                <Album
                  key={item.album.id}
                  rank={rank + 1}
                  artists={
                    item.album_artists.length > 0 &&
                    !(
                      item.album_artists.length === 1 &&
                      item.album_artists[0]?.name === "Various Artists"
                    )
                      ? item.album_artists
                      : [item.artist]
                  }
                  album={item.album}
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
