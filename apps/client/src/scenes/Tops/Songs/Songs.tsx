import InfiniteScroll from "react-infinite-scroll-component";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import AddToPlaylist from "../../../components/AddToPlaylist";
import { GridWrapper } from "../../../components/Grid";
import Header from "../../../components/Header";
import Loader from "../../../components/Loader";
import { DEFAULT_PLAYLIST_NB } from "../../../components/PlaylistDialog/PlaylistDialog";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { useSelectTracks } from "../../../services/hooks/useSelectTrack";
import {
  Selectable,
  SelectableContextProvider,
} from "../../../components/Selectable/Selectable.context";
import { RightClickable } from "../../../components/RightClickable/RightClickable";
import { TrackSelectionPopup } from "../../../components/History/Track/TrackSelectionPopup";
import Track from "./Track";
import TrackHeader from "./Track/TrackHeader";
import { TopOrderToggle, useTopOrder } from "../TopOrder";
import s from "./index.module.css";
import { PlaylistContext } from "../../../services/redux/modules/playlist/types";

export default function Songs() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);

  const [order, setOrder] = useTopOrder();
  const { items, hasMore, onNext } = useInfiniteScroll(
    interval,
    (start, end, nb, offset) =>
      api.getBestSongs(start, end, nb, offset, order),
    undefined,
    order,
  );

  const context: PlaylistContext = {
    type: "top",
    nb: DEFAULT_PLAYLIST_NB,
    interval: { start: interval.start.getTime(), end: interval.end.getTime() },
  };

  const { anchor, selectedTracks, setAnchor, setSelectedTracks, uniqSongIds } =
    useSelectTracks({ tracks: items.map((item) => item.track) });

  return (
    <>
      <div>
        <Header
          title={t("tops.songs.title")}
          subtitle={t(
            order === "asc" ? "tops.songs.subtitle_asc" : "tops.songs.subtitle",
          )}
        />
        <div className={s.content}>
          <TitleCard
            noBorder
            title={t("tops.songs.title")}
            right={
              <div className={s.actions}>
                <TopOrderToggle value={order} onChange={setOrder} />
                {/* The "top" playlist is built from the most listened songs */}
                {order === "desc" && <AddToPlaylist context={context} />}
              </div>
            }>
            <SelectableContextProvider
              selected={selectedTracks}
              setSelected={setSelectedTracks}>
              <InfiniteScroll
                next={onNext}
                hasMore={hasMore}
                dataLength={items.length}
                hasChildren={items.length > 0}
                loader={<Loader />}>
                <GridWrapper>
                  <TrackHeader />
                  {items.map((item, index) => (
                    <Selectable key={item.track.id} index={index}>
                      <RightClickable index={index} onRightClick={setAnchor}>
                        <Track
                          playable
                          rank={index + 1}
                          track={item.track}
                          album={item.album}
                          artists={
                            item.track_artists.length > 0
                              ? item.track_artists
                              : [item.artist]
                          }
                          count={item.count}
                          totalCount={item.total_count}
                          duration={item.duration_ms}
                          totalDuration={item.total_duration_ms}
                        />
                      </RightClickable>
                    </Selectable>
                  ))}
                </GridWrapper>
              </InfiniteScroll>
            </SelectableContextProvider>
          </TitleCard>
        </div>
      </div>
      <TrackSelectionPopup
        anchor={anchor}
        onClose={() => setAnchor(undefined)}
        songIds={uniqSongIds}
      />
    </>
  );
}
