import { Fragment } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  DetailFacts,
  DetailHero,
  DetailIdentity,
  DetailRanking,
  DetailTopBar,
} from "../../components/design/Detail";
import s from "../../components/design/detail.module.css";
import MediaRow from "../../components/design/MediaRow";
import Section from "../../components/design/Section";
import { usePlayDate } from "../../components/design/usePlayDate";
import { AlbumStatsResponse, api } from "../../services/apis/api";
import {
  formatHoursMinutes,
  formatNumber,
} from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import { getImage } from "../../services/tools";
import AlbumTracklist from "./AlbumTracklist";

interface AlbumStatsProps {
  stats: AlbumStatsResponse;
}

export default function AlbumStats({ stats }: AlbumStatsProps) {
  const { t } = useTranslation();
  const playDate = usePlayDate();
  const rank = useAPI(api.getAlbumRank, stats.album.id);

  const plays = stats.tracks.reduce((acc, { count }) => acc + count, 0);
  const year = stats.album.release_date?.slice(0, 4);
  const playedTime = stats.tracks.reduce(
    (acc, { track, count }) => acc + track.duration_ms * count,
    0,
  );
  const { first, last } = stats.firstLast;

  return (
    <div>
      <DetailTopBar back={{ to: "/top/albums", label: t("nav.albums") }} />
      <DetailHero square image={getImage(stats.album)} />
      <DetailIdentity
        cap={[t("album.kind"), year].filter(Boolean).join(" · ")}
        name={stats.album.name}
        compact
        sub={stats.artists.map((artist, index) => (
          <Fragment key={artist.id}>
            <Link to={`/artist/${artist.id}`}>{artist.name}</Link>
            {index < stats.artists.length - 1 && ", "}
          </Fragment>
        ))}
        spotify={{ type: "album", id: stats.album.id }}
      />
      <div className={s.columns}>
        <div>
          {rank ? (
            <DetailRanking
              label={t("artist.ranking")}
              rank={rank.index >= 0 ? rank.index + 1 : null}
              side={t("album.rank_all_time")}
              figures={[
                {
                  label: t("artist.plays"),
                  value: formatNumber(plays),
                },
                { label: t("artist.time"), value: formatHoursMinutes(playedTime) },
                {
                  label: t("album.tracks_played"),
                  value: formatNumber(stats.tracks.length),
                },
              ]}
            />
          ) : (
            <div className={clsx("sk", s.rankskeleton)} />
          )}
          <DetailFacts
            facts={[
              {
                label: t("artist.first_listen"),
                value: playDate(first.played_at),
                detail: first.track.name,
              },
              {
                label: t("artist.last_listen"),
                value: playDate(last.played_at),
                detail: last.track.name,
              },
            ]}
          />
          <Section title={t("album.most_listened_tracks")} flush>
            <ol className={s.list}>
              {stats.tracks.map(({ track, count }, index) => (
                <li key={track.id}>
                  <MediaRow
                    rank={index + 1}
                    noCover
                    to={`/song/${track.id}`}
                    title={track.name}
                    aside={
                      <span className={s.count}>{formatNumber(count)}</span>
                    }
                  />
                </li>
              ))}
            </ol>
          </Section>
        </div>
        <div>
          <AlbumTracklist albumId={stats.album.id} />
        </div>
      </div>
    </div>
  );
}
