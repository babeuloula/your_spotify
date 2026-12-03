import { Fragment, useEffect, useState } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import MediaRow from "../../../components/design/MediaRow";
import Section from "../../../components/design/Section";
import detail from "../../../components/design/detail.module.css";
import { api, AlbumTracklistResponse } from "../../../services/apis/api";
import { formatNumber, formatTrackLength } from "../../../services/format";
import s from "./index.module.css";

interface AlbumTracklistProps {
  albumId: string;
}

/** Tracks of the album from Spotify, with their plays */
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

  let content;
  if (result === null) {
    content = <div className={clsx("sk", s.skeleton)} />;
  } else if (result === "error") {
    content = <p className={s.muted}>{t("album.tracklist.unavailable")}</p>;
  } else {
    const multipleDiscs = result.tracks.some(
      (track) => track.disc_number !== result.tracks[0]?.disc_number,
    );
    content = (
      <>
        <ol className={detail.list}>
          {result.tracks.map((track, k) => (
            <Fragment key={track.id}>
              {multipleDiscs &&
                track.disc_number !== result.tracks[k - 1]?.disc_number && (
                  <li className={clsx("cap", s.disc)}>
                    {t("album.tracklist.disc", { number: track.disc_number })}
                  </li>
                )}
              <li className={clsx(track.count === 0 && s.unplayed)}>
                <MediaRow
                  rank={track.track_number}
                  noCover
                  to={track.trackId ? `/song/${track.trackId}` : undefined}
                  title={track.name}
                  subtitle={track.artists.map((artist) => artist.name).join(", ")}
                  aside={
                    <>
                      <span className={detail.count}>
                        {formatNumber(track.count)}
                      </span>
                      {formatTrackLength(track.duration_ms)}
                    </>
                  }
                />
              </li>
            </Fragment>
          ))}
        </ol>
        {result.others.length > 0 && (
          <>
            <h3 className={clsx("cap", s.disc)}>{t("album.tracklist.others")}</h3>
            <ul className={detail.list}>
              {result.others.map((other) => (
                <li key={other.trackId}>
                  <MediaRow
                    noCover
                    to={`/song/${other.trackId}`}
                    title={other.name}
                    aside={
                      <span className={detail.count}>
                        {formatNumber(other.count)}
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  }

  return (
    <Section title={t("album.tracklist.title")} flush>
      {content}
    </Section>
  );
}
