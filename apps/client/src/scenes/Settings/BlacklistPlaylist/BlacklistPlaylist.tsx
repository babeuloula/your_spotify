import { CircularProgress, IconButton, MenuItem, Select } from "@mui/material";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import UnblacklistIcon from "@mui/icons-material/CloseRounded";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import IdealImage from "../../../components/IdealImage";
import PlaylistName from "../../../components/PlaylistName";
import BlacklistPlaylistDialog from "../../../components/BlacklistPlaylistDialog";
import { api } from "../../../services/apis/api";
import { useAPI } from "../../../services/hooks/hooks";
import { selectBlacklistedPlaylists } from "../../../services/redux/modules/user/selector";
import { PlaylistInfo } from "../../../services/types";
import s from "../BlacklistArtist/index.module.css";

interface Asked {
  playlistId: string;
  playlist?: PlaylistInfo;
  blacklisted: boolean;
}

export default function BlacklistPlaylist() {
  const { t } = useTranslation();
  const [asked, setAsked] = useState<Asked | undefined>();
  const blacklisted = useSelector(selectBlacklistedPlaylists);
  const listened = useAPI(api.getListenedPlaylists);

  const playlists = useMemo(
    () =>
      new Map(
        (listened ?? []).map((item) => [item.playlistId, item.playlist]),
      ),
    [listened],
  );

  if (!listened) {
    return <CircularProgress />;
  }

  const notBlacklisted = listened.filter(
    (item) => !blacklisted.includes(item.playlistId),
  );
  const nameOf = (playlistId: string, playlist?: PlaylistInfo) =>
    playlist?.name ?? `${t("playlists.unknown")} (${playlistId})`;

  return (
    <TitleCard title={t("playlists.settings.title")}>
      <Text element="span" className={s.marginbottom} size="normal">
        {t("playlists.settings.description")}
      </Text>
      <div className={s.root}>
        <Select
          variant="standard"
          fullWidth
          displayEmpty
          value=""
          className={s.marginbottom}
          disabled={notBlacklisted.length === 0}
          onChange={(ev) => {
            const playlistId = ev.target.value;
            if (playlistId) {
              setAsked({
                playlistId,
                playlist: playlists.get(playlistId),
                blacklisted: false,
              });
            }
          }}>
          <MenuItem value="" disabled>
            {notBlacklisted.length === 0
              ? t("playlists.settings.pick_empty")
              : t("playlists.settings.pick")}
          </MenuItem>
          {notBlacklisted.map((item) => (
            <MenuItem key={item.playlistId} value={item.playlistId}>
              {t("playlists.settings.pick_item", {
                name: nameOf(item.playlistId, item.playlist),
                count: item.count,
              })}
            </MenuItem>
          ))}
        </Select>
        {blacklisted.length === 0 && (
          <Text className={s.none} size="normal">
            {t("playlists.settings.none")}
          </Text>
        )}
        {blacklisted.map((playlistId) => {
          const playlist = playlists.get(playlistId);
          return (
            <div key={playlistId} className={s.artist}>
              <IdealImage
                className={s.artistcover}
                images={playlist?.images?.length ? playlist.images : null}
                size={48}
                width={48}
                height={48}
                alt={t("playlists.cover_alt")}
              />
              <PlaylistName playlistId={playlistId} playlist={playlist} />
              <IconButton
                className={s.unblacklist}
                aria-label={t("playlists.blacklist.unaction")}
                onClick={() =>
                  setAsked({ playlistId, playlist, blacklisted: true })
                }>
                <UnblacklistIcon />
              </IconButton>
            </div>
          );
        })}
        <BlacklistPlaylistDialog
          playlistId={asked?.playlistId}
          playlistName={
            asked ? nameOf(asked.playlistId, asked.playlist) : undefined
          }
          blacklisted={asked?.blacklisted ?? false}
          onClose={() => setAsked(undefined)}
        />
      </div>
    </TitleCard>
  );
}
