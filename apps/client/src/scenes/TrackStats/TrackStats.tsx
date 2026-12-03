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
import TrackActions from "../../components/design/TrackActions";
import { api, TrackStatsResponse } from "../../services/apis/api";
import { getLocale } from "../../services/date";
import {
  formatHoursMinutes,
  formatNumber,
  formatPercent,
  formatTrackLength,
  percentOf,
} from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import { buildFromDateId } from "../../services/stats";
import { getImage } from "../../services/tools";
import { usePlayDate } from "../../components/design/usePlayDate";

interface TrackStatsProps {
  trackId: string;
  stats: TrackStatsResponse;
}

export default function TrackStats({ trackId, stats }: TrackStatsProps) {
  const { t } = useTranslation();
  const playDate = usePlayDate();
  const rank = useAPI(api.getTrackRank, trackId);

  const albumById = Object.fromEntries(
    stats.listenedOn.map((item) => [item.album.id, item.album]),
  );
  const [bestPeriod] = stats.bestPeriod;
  const year = stats.album?.release_date?.slice(0, 4);

  return (
    <div>
      <DetailTopBar back={{ to: "/top/songs", label: t("nav.songs") }} />
      <DetailHero square image={getImage(stats.album)} />
      <DetailIdentity
        cap={[stats.album?.name, year].filter(Boolean).join(" · ")}
        name={stats.track.name}
        compact
        sub={stats.artists.map((artist, index) => (
          <Fragment key={artist.id}>
            <Link to={`/artist/${artist.id}`}>{artist.name}</Link>
            {index < stats.artists.length - 1 && ", "}
          </Fragment>
        ))}
        spotify={{ type: "track", id: stats.track.id }}
        actions={<TrackActions track={stats.track} />}
      />
      <div className={s.columns}>
        <div>
          {rank ? (
            <DetailRanking
              label={t("artist.ranking")}
              rank={rank.index >= 0 ? rank.index + 1 : null}
              side={t("track.rank_all_time")}
              figures={[
                {
                  label: t("artist.plays"),
                  value: formatNumber(stats.total.count),
                },
                {
                  label: t("artist.time"),
                  value: formatHoursMinutes(
                    stats.total.count * stats.track.duration_ms,
                  ),
                },
                {
                  label: t("track.length"),
                  value: formatTrackLength(stats.track.duration_ms),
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
                value: playDate(stats.firstLast.first.played_at),
              },
              {
                label: t("artist.last_listen"),
                value: playDate(stats.firstLast.last.played_at),
              },
              ...(bestPeriod
                ? [
                    {
                      label: t("artist.best_month"),
                      value: new Intl.DateTimeFormat(getLocale(), {
                        month: "long",
                        year: "numeric",
                      }).format(buildFromDateId(bestPeriod._id)),
                      detail: t("track.best_month_detail", {
                        count: bestPeriod.count,
                        plays: formatNumber(bestPeriod.count),
                        share: formatPercent(
                          percentOf(bestPeriod.count, bestPeriod.total),
                        ),
                      }),
                    },
                  ]
                : []),
            ]}
          />
          <Section title={t("track.artists")} flush>
            <ul className={s.list}>
              {stats.artists.map((artist, index) => (
                <li key={artist.id}>
                  <MediaRow
                    round
                    to={`/artist/${artist.id}`}
                    image={getImage(artist)}
                    title={artist.name}
                    subtitle={
                      index === 0
                        ? t("track.main_artist")
                        : t("track.featured_artist")
                    }
                  />
                </li>
              ))}
            </ul>
          </Section>
        </div>
        <div>
          {stats.listenedOn.length > 1 && (
            <Section title={t("track.listened_on")} flush>
              <ul className={s.list}>
                {stats.listenedOn.map(({ album, count }) => (
                  <li key={album.id}>
                    <MediaRow
                      to={`/album/${album.id}`}
                      image={getImage(album)}
                      title={album.name}
                      subtitle={album.release_date?.slice(0, 4)}
                      aside={
                        <span className={s.count}>{formatNumber(count)}</span>
                      }
                    />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={t("track.recent")} flush>
            <ul className={s.list}>
              {stats.recentHistory.map((info) => {
                const album = albumById[info.albumId] ?? stats.album;
                return (
                  <li key={info._id}>
                    <MediaRow
                      image={getImage(album)}
                      title={playDate(info.played_at, true)}
                      subtitle={album?.name}
                    />
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
