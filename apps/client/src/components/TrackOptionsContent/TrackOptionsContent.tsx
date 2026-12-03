import { useState } from "react";
import {
  Play,
  PlusCircle,
  Prohibit,
  Queue,
  SpotifyLogo,
  User,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useIsGuest } from "../../services/hooks/hooks";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import { selectBlacklistedArtist } from "../../services/redux/modules/user/selector";
import {
  playTrack,
  queueTrack,
} from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import { Track } from "../../services/types";
import BlacklistArtistDialog from "../BlacklistArtistDialog";
import s from "./index.module.css";

interface TrackOptionsContentProps {
  onClose: () => void;
  track: Track;
  /** Main artist, to name it in the blacklist entry */
  artist?: { id: string; name: string };
  /** Compact rows of a desktop menu, instead of the rows of a sheet */
  variant?: "sheet" | "menu";
}

/** Actions on a song: in the long press sheet and in the ⋯ menu */
export default function TrackOptionsContent({
  onClose,
  track,
  artist,
  variant = "sheet",
}: TrackOptionsContentProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const isGuest = useIsGuest();
  const artistId = artist?.id ?? track.artists[0];
  const blacklisted = useSelector(selectBlacklistedArtist(artistId ?? ""));
  const [blacklistOpen, setBlacklistOpen] = useState(false);

  const add = () => {
    onClose();
    dispatch(setPlaylistContext({ type: "specific", songIds: [track.id] }));
  };
  const play = () => {
    onClose();
    dispatch(playTrack(track.id)).catch(console.error);
  };
  const queue = () => {
    onClose();
    dispatch(queueTrack(track.id)).catch(console.error);
  };

  const option = clsx(s.option, variant === "menu" && s.menuoption);
  const icon = variant === "sheet" ? 22 : 18;

  return (
    <div className={clsx(variant === "menu" && s.menu)} role="menu">
      {!isGuest && (
        <>
          <button type="button" role="menuitem" className={option} onClick={play}>
            <Play size={icon} aria-hidden />
            {t("track_options.play")}
          </button>
          <button type="button" role="menuitem" className={option} onClick={queue}>
            <Queue size={icon} aria-hidden />
            {t("track_options.add_to_queue")}
          </button>
          <button type="button" role="menuitem" className={option} onClick={add}>
            <PlusCircle size={icon} aria-hidden />
            {t("track_options.add_to_playlist")}
          </button>
        </>
      )}
      <a
        role="menuitem"
        className={option}
        href={`https://open.spotify.com/track/${track.id}`}
        target="_blank"
        rel="noreferrer"
        onClick={onClose}>
        <SpotifyLogo size={icon} aria-hidden />
        {t("artist.open_spotify")}
      </a>
      {artistId && (
        <Link
          role="menuitem"
          className={option}
          to={`/artist/${artistId}`}
          onClick={onClose}>
          <User size={icon} aria-hidden />
          {t("track_options.see_artist")}
        </Link>
      )}
      {!isGuest && artistId && (
        <>
          {variant === "menu" && <span className={s.separator} />}
          <button
            type="button"
            role="menuitem"
            className={clsx(option, s.danger)}
            onClick={() => setBlacklistOpen(true)}>
            <Prohibit size={icon} aria-hidden />
            {artist
              ? t(
                  blacklisted
                    ? "track_options.unblacklist_named"
                    : "track_options.blacklist_named",
                  { name: artist.name },
                )
              : t(blacklisted ? "blacklist.unaction" : "blacklist.action")}
          </button>
          <BlacklistArtistDialog
            blacklisted={blacklisted}
            artistId={blacklistOpen ? artistId : undefined}
            artistName={artist?.name ?? ""}
            onClose={() => {
              setBlacklistOpen(false);
              onClose();
            }}
          />
        </>
      )}
    </div>
  );
}
