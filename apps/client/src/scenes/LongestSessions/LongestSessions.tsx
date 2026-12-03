import { useState } from "react";
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import MediaRow from "../../components/design/MediaRow";
import Header from "../../components/Header";
import { api } from "../../services/apis/api";
import { getLocale } from "../../services/date";
import { durationParts, formatNumber, formatTime } from "../../services/format";
import { useLoadArtists } from "../../services/hooks/artist";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { getImage } from "../../services/tools";
import { Album, Track, TrackInfo } from "../../services/types";
import s from "./index.module.css";

interface SessionProps {
  rank: number;
  plays: TrackInfo[];
  tracks: Record<string, Track>;
  albums: Record<string, Album>;
}

function Session({ rank, plays, tracks, albums }: SessionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { artists } = useLoadArtists(
    open ? [...new Set(plays.map((play) => play.primaryArtistId))] : [],
  );
  const first = plays[0];
  const last = plays[plays.length - 1];
  if (!first || !last) {
    return null;
  }
  const start = new Date(first.played_at);
  const end = new Date(new Date(last.played_at).getTime() + last.durationMs);
  const { hours, minutes } = durationParts(end.getTime() - start.getTime());
  const day = new Intl.DateTimeFormat(getLocale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(start);

  return (
    <li className={s.session}>
      <button
        type="button"
        className={s.head}
        aria-expanded={open}
        onClick={() => setOpen(!open)}>
        <span className={clsx("d", s.rank)}>{rank}</span>
        <span className={s.texts}>
          <span className={clsx("d", s.duration)}>
            {hours > 0 && (
              <>
                {hours}
                <span className="u">{t("format.unit_hours")}</span>
              </>
            )}
            {String(minutes).padStart(hours > 0 ? 2 : 1, "0")}
            <span className="u">{t("format.unit_minutes")}</span>
          </span>
          <span className={clsx("tn", s.detail)}>
            {t("sessions.detail", {
              day,
              start: formatTime(start),
              end: formatTime(end),
              count: plays.length,
              songs: formatNumber(plays.length),
            })}
          </span>
        </span>
        {open ? <CaretUp size={18} aria-hidden /> : <CaretDown size={18} aria-hidden />}
      </button>
      {open && (
        <ol className={s.plays}>
          {plays.map((play) => {
            const track = tracks[play.id];
            const album = albums[play.albumId];
            return (
              <li key={play._id}>
                <MediaRow
                  image={getImage(album)}
                  to={track ? `/song/${track.id}` : undefined}
                  title={track?.name ?? play.id}
                  subtitle={artists[play.primaryArtistId]?.name}
                  aside={formatTime(new Date(play.played_at))}
                />
              </li>
            );
          })}
        </ol>
      )}
    </li>
  );
}

export default function LongestSessions() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(api.getLongestSessions, interval.start, interval.end);
  const sessions = result?.filter(
    (session) => session.distanceToLast.distance.length >= 1,
  );

  return (
    <div>
      <Header title={t("sessions.title")} tinyTitle={t("sessions.tiny_title")} />
      {!sessions && (
        <div className={s.loading} aria-busy="true" aria-label={t("sessions.loading")}>
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className={clsx("sk", s.skrow)} />
          ))}
        </div>
      )}
      {sessions && sessions.length === 0 && (
        <p className={s.empty}>{t("sessions.empty")}</p>
      )}
      {sessions && sessions.length > 0 && (
        <>
          <p className={s.intro}>{t("sessions.intro")}</p>
          <ol className={s.list}>
            {sessions.map((session, index) => (
              <Session
                key={session.distanceToLast.distance
                  .map((e) => e.info._id)
                  .join(",")}
                rank={index + 1}
                plays={session.distanceToLast.distance.map((e) => e.info)}
                tracks={session.full_tracks}
                albums={session.full_albums}
              />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
