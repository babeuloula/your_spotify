import { useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import BlacklistPlaylistDialog from "../../../components/BlacklistPlaylistDialog";
import { GridWrapper } from "../../../components/Grid";
import Header from "../../../components/Header";
import Loader from "../../../components/Loader";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import {
  selectBlacklistedPlaylists,
  selectRawIntervalDetail,
} from "../../../services/redux/modules/user/selector";
import { PlaylistInfo } from "../../../services/types";
import Playlist from "./Playlist";
import PlaylistHeader from "./Playlist/PlaylistHeader";
import s from "./index.module.css";

export default function Playlists() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const blacklisted = useSelector(selectBlacklistedPlaylists);
  const [asked, setAsked] = useState<
    { playlistId: string; playlist?: PlaylistInfo } | undefined
  >();
  // Blacklisted playlists leave the ranking: reload it when the list changes
  const { items, hasMore, onNext } = useInfiniteScroll(
    interval,
    api.getBestPlaylists,
    undefined,
    blacklisted.join(","),
  );

  return (
    <div>
      <Header
        title={t("playlists.top.title")}
        subtitle={t("playlists.top.subtitle")}
      />
      <div className={s.content}>
        <TitleCard title={t("playlists.top.title")} noBorder>
          <Text size="normal" greyed className={s.notice}>
            {t("playlists.top.notice")}
          </Text>
          <InfiniteScroll
            next={onNext}
            hasMore={hasMore}
            dataLength={items.length}
            hasChildren={items.length > 0}
            loader={<Loader />}>
            <GridWrapper>
              <PlaylistHeader />
              {items.map((item, rank) => (
                <Playlist
                  key={item.playlistId}
                  rank={rank + 1}
                  playlistId={item.playlistId}
                  playlist={item.playlist}
                  count={item.count}
                  totalCount={item.total_count}
                  duration={item.duration_ms}
                  totalDuration={item.total_duration_ms}
                  onBlacklist={() =>
                    setAsked({
                      playlistId: item.playlistId,
                      playlist: item.playlist,
                    })
                  }
                />
              ))}
            </GridWrapper>
          </InfiniteScroll>
          {!hasMore && items.length === 0 && (
            <Text size="normal">{t("playlists.top.empty")}</Text>
          )}
        </TitleCard>
      </div>
      <BlacklistPlaylistDialog
        playlistId={asked?.playlistId}
        playlistName={asked?.playlist?.name ?? t("playlists.unknown")}
        blacklisted={false}
        onClose={() => setAsked(undefined)}
      />
    </div>
  );
}
