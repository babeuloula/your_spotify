import { useState } from "react";
import { Prohibit } from "@phosphor-icons/react";
import { Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import BlacklistPlaylistDialog from "../../../components/BlacklistPlaylistDialog";
import MediaRow from "../../../components/design/MediaRow";
import { api } from "../../../services/apis/api";
import { formatNumber } from "../../../services/format";
import { useIsGuest } from "../../../services/hooks/hooks";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import {
  selectBlacklistedPlaylists,
  selectRawIntervalDetail,
} from "../../../services/redux/modules/user/selector";
import { getAtLeastImage } from "../../../services/tools";
import { PlaylistInfo } from "../../../services/types";
import TopsPage from "../TopsPage";
import s from "../TopsPage.module.css";

export default function Playlists() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const blacklisted = useSelector(selectBlacklistedPlaylists);
  const isGuest = useIsGuest();
  const [asked, setAsked] = useState<
    { playlistId: string; playlist?: PlaylistInfo } | undefined
  >();
  // Blacklisted playlists leave the ranking: reload it when the list changes
  const { items, hasMore, loading, onNext } = useInfiniteScroll(
    interval,
    api.getBestPlaylists,
    undefined,
    blacklisted.join(","),
    false,
  );

  return (
    <>
      <TopsPage
        title={t("playlists.top.title")}
        notice={t("playlists.top.notice")}
        loading={loading}
        empty={
          items.length === 0 && (
            <p className={s.empty}>{t("playlists.top.empty")}</p>
          )
        }
        hasMore={hasMore}
        onNext={onNext}>
        {items.map((item, index) => (
          <li key={item.playlistId}>
            <MediaRow
              large
              rank={index + 1}
              image={
                item.playlist?.images?.length
                  ? getAtLeastImage(item.playlist.images, 44)
                  : undefined
              }
              title={
                <a
                  className={s.external}
                  href={`https://open.spotify.com/playlist/${item.playlistId}`}
                  target="_blank"
                  rel="noreferrer"
                  title={item.playlist?.name ?? t("playlists.unknown_hint")}>
                  {item.playlist?.name ?? t("playlists.unknown")}
                </a>
              }
              aside={<span className={s.count}>{formatNumber(item.count)}</span>}
              actions={
                isGuest ? undefined : (
                  <Tooltip title={t("playlists.blacklist.action")}>
                    <button
                      type="button"
                      className={s.iconbutton}
                      aria-label={t("playlists.blacklist.action")}
                      onClick={() =>
                        setAsked({
                          playlistId: item.playlistId,
                          playlist: item.playlist,
                        })
                      }>
                      <Prohibit size={20} aria-hidden />
                    </button>
                  </Tooltip>
                )
              }
            />
          </li>
        ))}
      </TopsPage>
      <BlacklistPlaylistDialog
        playlistId={asked?.playlistId}
        playlistName={asked?.playlist?.name ?? t("playlists.unknown")}
        blacklisted={false}
        onClose={() => setAsked(undefined)}
      />
    </>
  );
}
