import { Fragment, useEffect, useState } from "react";
import { CircularProgress } from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api, AlbumTracklistResponse } from "../../../services/apis/api";
import TitleCard from "../../../components/TitleCard";
import Text from "../../../components/Text";
import s from "./index.module.css";

interface AlbumTracklistProps {
  albumId: string;
}

const formatTrackDuration = (ms: number) => {
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
};

export default function AlbumTracklist({ albumId }: AlbumTracklistProps) {
  const { t } = useTranslation();
  const [result, setResult] = useState<
    AlbumTracklistResponse | "error" | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    api
      .getAlbumTracklist(albumId)
      .then(({ data }) => !cancelled && setResult(data))
      .catch(() => !cancelled && setResult("error"));
    return () => {
      cancelled = true;
    };
  }, [albumId]);

  if (result === null) {
    return (
      <TitleCard title={t("album.tracklist.title")}>
        <CircularProgress size={24} />
      </TitleCard>
    );
  }

  if (result === "error") {
    return (
      <TitleCard title={t("album.tracklist.title")}>
        <Text size="normal">{t("album.tracklist.unavailable")}</Text>
      </TitleCard>
    );
  }

  const multipleDiscs = result.tracks.some(
    (track) => track.disc_number !== result.tracks[0]?.disc_number,
  );

  return (
    <TitleCard title={t("album.tracklist.title")}>
      <div className={s.list}>
        {result.tracks.map((track, k) => (
          <Fragment key={track.id}>
            {multipleDiscs &&
              track.disc_number !== result.tracks[k - 1]?.disc_number && (
                <Text element="strong" size="normal" className={s.disc}>
                  {t("album.tracklist.disc", { number: track.disc_number })}
                </Text>
              )}
            <div className={clsx(s.row, { [s.unplayed]: track.count === 0 })}>
              <Text size="normal" greyed className={s.number}>
                {track.track_number}
              </Text>
              <div className={s.name}>
                {track.trackId ? (
                  <Link to={`/song/${track.trackId}`} title={track.name}>
                    {track.name}
                  </Link>
                ) : (
                  <span title={track.name}>{track.name}</span>
                )}
                <Text size="small" greyed className={s.artists}>
                  {track.artists.map((artist) => artist.name).join(", ")}
                </Text>
              </div>
              <Text size="normal" greyed className={s.duration}>
                {formatTrackDuration(track.duration_ms)}
              </Text>
              <Text size="normal" className={s.count}>
                {t("album.times", { count: track.count })}
              </Text>
            </div>
          </Fragment>
        ))}
        {result.others.length > 0 && (
          <>
            <Text element="strong" size="normal" className={s.disc}>
              {t("album.tracklist.others")}
            </Text>
            {result.others.map((other) => (
              <div key={other.trackId} className={s.row}>
                <Text size="normal" greyed className={s.number}>
                  –
                </Text>
                <div className={s.name}>
                  <Link to={`/song/${other.trackId}`} title={other.name}>
                    {other.name}
                  </Link>
                </div>
                <Text size="normal" className={s.count}>
                  {t("album.times", { count: other.count })}
                </Text>
              </div>
            ))}
          </>
        )}
      </div>
    </TitleCard>
  );
}
