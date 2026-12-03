import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import AddToPlaylist from "../../../components/AddToPlaylist";
import MediaRow from "../../../components/design/MediaRow";
import { TrackSelectionPopup } from "../../../components/History/Track/TrackSelectionPopup";
import { useSider } from "../../../components/Layout/useSider";
import LongClickableTrack from "../../../components/LongClickableTrack";
import { DEFAULT_PLAYLIST_NB } from "../../../components/PlaylistDialog/PlaylistDialog";
import { RightClickable } from "../../../components/RightClickable/RightClickable";
import {
  Selectable,
  SelectableContextProvider,
} from "../../../components/Selectable/Selectable.context";
import TrackOptions from "../../../components/TrackOptions";
import { api } from "../../../services/apis/api";
import { formatNumber } from "../../../services/format";
import { useAPI } from "../../../services/hooks/hooks";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { useSelectTracks } from "../../../services/hooks/useSelectTrack";
import { PlaylistContext } from "../../../services/redux/modules/playlist/types";
import { selectRawIntervalDetail } from "../../../services/redux/modules/user/selector";
import { getImage } from "../../../services/tools";
import { Timesplit } from "../../../services/types";
import { useTopOrder } from "../TopOrder";
import { RankEvolution, usePreviousRanks } from "../RankEvolution";
import TopsPage from "../TopsPage";
import s from "../TopsPage.module.css";

export default function Songs() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const { siderIsDrawer: mobile } = useSider();
  const [order, setOrder] = useTopOrder();
  const { items, hasMore, loading, onNext } = useInfiniteScroll(
    interval,
    (start, end, nb, offset) =>
      api.getBestSongs(start, end, nb, offset, order),
    undefined,
    order,
    false,
  );
  const ranks = usePreviousRanks(
    "songs",
    interval,
    order === "desc" ? items.map((item) => item.track.id) : [],
  );
  const totals = useAPI(api.songsPer, interval.start, interval.end, Timesplit.all);

  const context: PlaylistContext = {
    type: "top",
    nb: DEFAULT_PLAYLIST_NB,
    interval: { start: interval.start.getTime(), end: interval.end.getTime() },
  };

  const { anchor, selectedTracks, setAnchor, setSelectedTracks, uniqSongIds } =
    useSelectTracks({ tracks: items.map((item) => item.track) });

  const total = totals?.[0];

  return (
    <>
      <TopsPage
        title={t("tops.songs.title")}
        summary={
          total &&
          t("tops.songs.summary", {
            songs: formatNumber(total.differents),
            plays: formatNumber(total.count),
            count: total.count,
          })
        }
        order={{ value: order, onChange: setOrder }}
        // The "top" playlist is built from the most listened songs
        actions={order === "desc" && <AddToPlaylist context={context} />}
        loading={loading}
        empty={
          items.length === 0 && <p className={s.empty}>{t("common.no_data")}</p>
        }
        hasMore={hasMore}
        onNext={onNext}>
        <SelectableContextProvider
          selected={selectedTracks}
          setSelected={setSelectedTracks}>
          {items.map((item, index) => {
            const artists =
              item.track_artists.length > 0 ? item.track_artists : [item.artist];
            return (
              <li key={item.track.id}>
                <Selectable index={index}>
                  <RightClickable index={index} onRightClick={setAnchor}>
                    <LongClickableTrack
                      track={item.track}
                      artist={item.artist}
                      album={item.album}>
                      <MediaRow
                        large
                        rank={index + 1}
                        image={getImage(item.album)}
                        title={item.track.name}
                        titleTo={`/song/${item.track.id}`}
                        subtitle={[
                          artists.map((artist) => artist.name).join(", "),
                          item.album?.name,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        aside={
                  <>
                    <span className={s.count}>{formatNumber(item.count)}</span>
                    {order === "desc" && (
                      <RankEvolution
                        rank={index + 1}
                        previous={ranks[item.track.id]}
                      />
                    )}
                  </>
                }
                        actions={
                          mobile ? undefined : (
                            <TrackOptions track={item.track} artist={item.artist} />
                          )
                        }
                      />
                    </LongClickableTrack>
                  </RightClickable>
                </Selectable>
              </li>
            );
          })}
        </SelectableContextProvider>
      </TopsPage>
      <TrackSelectionPopup
        anchor={anchor}
        onClose={() => setAnchor(undefined)}
        songIds={uniqSongIds}
      />
    </>
  );
}
