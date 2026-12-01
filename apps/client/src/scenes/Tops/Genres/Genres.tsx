import InfiniteScroll from "react-infinite-scroll-component";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { GridWrapper } from "../../../components/Grid";
import Header from "../../../components/Header";
import Loader from "../../../components/Loader";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import Genre from "./Genre";
import GenreHeader from "./Genre/GenreHeader";
import s from "./index.module.css";

export default function Genres() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const { items, hasMore, onNext } = useInfiniteScroll(
    interval,
    api.getBestGenres,
  );

  return (
    <div>
      <Header
        title={t("tops.genres.title")}
        subtitle={t("tops.genres.subtitle")}
      />
      <div className={s.content}>
        <TitleCard title={t("tops.genres.title")} noBorder>
          <InfiniteScroll
            next={onNext}
            hasMore={hasMore}
            dataLength={items.length}
            hasChildren={items.length > 0}
            loader={<Loader />}>
            <GridWrapper>
              <GenreHeader />
              {items.map((item, rank) => (
                <Genre
                  key={item.genre}
                  rank={rank + 1}
                  genre={item.genre}
                  artists={item.artists}
                  count={item.count}
                  totalCount={item.total_count}
                  duration={item.duration_ms}
                  totalDuration={item.total_duration_ms}
                />
              ))}
            </GridWrapper>
          </InfiniteScroll>
          {!hasMore && items.length === 0 && (
            <Text size="normal">{t("tops.genres.empty")}</Text>
          )}
        </TitleCard>
      </div>
    </div>
  );
}
