import { useMemo, useRef, useState } from "react";
import { Menu, MenuItem } from "@mui/material";
import { CaretLeft, DotsThree, SpotifyLogo } from "@phosphor-icons/react";
import clsx from "clsx";
import { isSameDay, startOfMonth, subDays, subMonths } from "date-fns";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import BlacklistArtistDialog from "../../components/BlacklistArtistDialog";
import Delta from "../../components/design/Delta";
import MediaRow from "../../components/design/MediaRow";
import RankLine, { RankPoint } from "../../components/design/RankLine";
import Section from "../../components/design/Section";
import FollowedArtistIcon from "../../components/FollowedArtistIcon";
import { IntervalSelector } from "../../components/IntervalSelector";
import { api, ArtistStatsResponse } from "../../services/apis/api";
import { formatPeriodRange, getLocale } from "../../services/date";
import {
  durationParts,
  formatNumber,
  formatPercent,
  formatTime,
  percentOf,
} from "../../services/format";
import { useFollowedArtists } from "../../services/hooks/followedArtists";
import { useAPI, useIsGuest } from "../../services/hooks/hooks";
import {
  IntervalDetail,
  persistIntervalDetail,
} from "../../services/intervals";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import { setDataInterval } from "../../services/redux/modules/user/reducer";
import {
  selectBlacklistedArtist,
  selectIntervalDetail,
  selectRawIntervalDetail,
} from "../../services/redux/modules/user/selector";
import { intervalDetailToRedux } from "../../services/redux/modules/user/utils";
import { useAppDispatch } from "../../services/redux/tools";
import { buildFromDateId, getLastPeriod } from "../../services/stats";
import { getImage } from "../../services/tools";
import { DateId, Timesplit } from "../../services/types";
import s from "./index.module.css";

const TOP_TRACKS = 5;
const RANK_MONTHS = 12;

interface ArtistStatsProps {
  artistId: string;
  stats: ArtistStatsResponse;
}

/** "Today, 07:58", "14 March 2019" */
function usePlayDate() {
  const { t } = useTranslation();
  return (value: string) => {
    const date = new Date(value);
    const today = new Date();
    if (isSameDay(date, today)) {
      return t("artist.today_at", { time: formatTime(date) });
    }
    if (isSameDay(date, subDays(today, 1))) {
      return t("artist.yesterday_at", { time: formatTime(date) });
    }
    return new Intl.DateTimeFormat(getLocale(), {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  };
}

function ArtistActions({
  artistId,
  artistName,
}: {
  artistId: string;
  artistName: string;
}) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const isGuest = useIsGuest();
  const blacklisted = useSelector(selectBlacklistedArtist(artistId));
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [blacklistOpen, setBlacklistOpen] = useState(false);

  if (isGuest) {
    return null;
  }

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={s.round}
        aria-label={t("artist.more_actions")}
        aria-haspopup="menu"
        onClick={() => setOpen(true)}>
        <DotsThree size={22} weight="bold" aria-hidden />
      </button>
      <Menu anchorEl={ref.current} open={open} onClose={() => setOpen(false)}>
        <MenuItem
          onClick={() => {
            dispatch(setPlaylistContext({ type: "top-artist", nb: 10, artistId }));
            setOpen(false);
          }}>
          {t("playlist.create")}
        </MenuItem>
        <MenuItem
          className={s.destructive}
          onClick={() => {
            setBlacklistOpen(true);
            setOpen(false);
          }}>
          {t(blacklisted ? "blacklist.unaction" : "blacklist.action")}
        </MenuItem>
      </Menu>
      <BlacklistArtistDialog
        blacklisted={blacklisted}
        artistId={blacklistOpen ? artistId : undefined}
        artistName={artistName}
        onClose={() => setBlacklistOpen(false)}
      />
    </>
  );
}

function Ranking({
  artistId,
  stats,
}: {
  artistId: string;
  stats: ArtistStatsResponse;
}) {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const startTime = interval.start.getTime();
  const endTime = interval.end.getTime();
  const previous = useMemo(
    () => getLastPeriod(new Date(startTime), new Date(endTime)),
    [startTime, endTime],
  );
  const rank = useAPI(api.getArtistRank, artistId, interval.start, interval.end);
  const rankOld = useAPI(
    api.getArtistRank,
    artistId,
    previous.start,
    previous.end,
  );
  const artists = useAPI(
    api.differentArtistsPer,
    interval.start,
    interval.end,
    Timesplit.all,
  );
  const time = useAPI(api.timePer, interval.start, interval.end, Timesplit.all);

  if (!rank || !rankOld || !artists || !time) {
    return <div className={clsx("sk", s.rankskeleton)} />;
  }

  const plays = stats.total.count;
  const duration = stats.weekdayRepartition.reduce(
    (acc, day) => acc + day.duration,
    0,
  );
  const { hours, minutes } = durationParts(duration);
  const share = percentOf(duration, time[0]?.count ?? 0);
  const position = rank.index + 1;
  const previousRange = formatPeriodRange(previous.start, previous.end, false);

  let evolution;
  if (rankOld.index < 0) {
    evolution = <span className={s.new}>{t("artist.rank_new")}</span>;
  } else {
    // A better rank is a smaller number
    const gained = rankOld.index - rank.index;
    evolution = (
      <span className={s.evolution}>
        {gained === 0 ? (
          <span className={s.flat}>=</span>
        ) : (
          <Delta value={gained} className={s.rankdelta} />
        )}{" "}
        {t("artist.versus", { range: previousRange })}
      </span>
    );
  }

  return (
    <section aria-label={t("artist.ranking")} className={s.ranking}>
      {rank.index >= 0 ? (
        <div className={s.rankrow}>
          <span className={s.figure}>
            <span className="cap">{t("artist.rank")}</span>
            <span className={clsx("d", s.rankvalue)}>
              <span className={clsx("u", s.rankunit)}>{t("artist.rank_prefix")}</span>
              {position}
            </span>
          </span>
          <span className={clsx("tn", s.rankof)}>
            {t("artist.rank_of", {
              count: artists[0]?.differents ?? 0,
              total: formatNumber(artists[0]?.differents ?? 0),
            })}
            <br />
            {evolution}
          </span>
        </div>
      ) : (
        <p className={s.notlistened}>{t("artist.no_listening_in_period")}</p>
      )}
      <div className={s.triple}>
        <span className={s.figure}>
          <span className="cap">{t("artist.plays")}</span>
          <span className={clsx("d", s.mid)}>{formatNumber(plays)}</span>
        </span>
        <span className={s.figure}>
          <span className="cap">{t("artist.time")}</span>
          <span className={clsx("d", s.mid)}>
            {hours > 0 ? (
              <>
                {formatNumber(hours)}
                <span className="u">{t("format.unit_hours")}</span>
                {String(minutes).padStart(2, "0")}
              </>
            ) : (
              <>
                {minutes}
                <span className="u">{t("format.unit_minutes")}</span>
              </>
            )}
          </span>
        </span>
        <span className={s.figure}>
          <span className="cap">{t("artist.share")}</span>
          <span className={clsx("d", s.mid)}>
            {share}
            <span className="u">%</span>
          </span>
        </span>
      </div>
      {stats.total.featured > 0 && (
        <p className={clsx("tn", s.featured)}>
          {t("artist.featured_count", { count: stats.total.featured })}
        </p>
      )}
    </section>
  );
}

function MonthlyRank({ artistId, name }: { artistId: string; name: string }) {
  const { t } = useTranslation();
  // The last twelve months, whatever the selected period
  const { start, end } = useMemo(() => {
    const now = new Date();
    return { start: startOfMonth(subMonths(now, RANK_MONTHS - 1)), end: now };
  }, []);
  const result = useAPI(
    api.getArtistRankTimeline,
    artistId,
    start,
    end,
    Timesplit.month,
  );

  if (!result) {
    return <div className={clsx("sk", s.chartskeleton)} />;
  }

  const monthFormat = new Intl.DateTimeFormat(getLocale(), { month: "short" });
  const points: RankPoint[] = Array.from({ length: RANK_MONTHS }, (_, i) => {
    const month = startOfMonth(subMonths(end, RANK_MONTHS - 1 - i));
    const found = result.find(
      (r) =>
        r._id &&
        buildFromDateId(r._id as DateId).getTime() === month.getTime(),
    );
    return {
      label: i % 3 === 0 || i === RANK_MONTHS - 1 ? monthFormat.format(month) : "",
      rank: found?.rank ?? null,
    };
  });

  if (points.every((p) => p.rank === null)) {
    return <p className={s.muted}>{t("artist.monthly_empty")}</p>;
  }

  // Since when the artist holds the current rank
  const lastIndex = points.length - 1;
  const last = points[lastIndex]?.rank ?? null;
  let since = lastIndex;
  while (since > 0 && points[since - 1]?.rank === last) {
    since -= 1;
  }
  const sinceMonth = startOfMonth(subMonths(end, RANK_MONTHS - 1 - since));
  const annotation =
    last !== null
      ? since < lastIndex
        ? t("artist.rank_since", {
            rank: last,
            month: monthFormat.format(sinceMonth),
          })
        : t("artist.rank_now", { rank: last })
      : undefined;

  return (
    <RankLine
      points={points}
      annotation={annotation}
      rankLabel={(rank) => t("artist.rank_short", { rank })}
      summary={t("artist.rank_summary", {
        name,
        ranks: points
          .map((p) => (p.rank === null ? "–" : String(p.rank)))
          .join(", "),
      })}
    />
  );
}

function Weekdays({
  days,
  name,
}: {
  days: ArtistStatsResponse["weekdayRepartition"];
  name: string;
}) {
  const { t } = useTranslation();
  const total = days.reduce((acc, day) => acc + day.count, 0);
  const shares = Array.from({ length: 7 }, (_, i) =>
    percentOf(days.find((d) => d._id === i + 1)?.count ?? 0, total),
  );
  const max = Math.max(1, ...shares);
  const best = shares.indexOf(Math.max(...shares));
  // Monday first, in the current language
  const names = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(getLocale(), { weekday: "short" }).format(
      new Date(2024, 0, 1 + i),
    ),
  );

  return (
    <>
      <div
        role="img"
        className={s.weekdays}
        aria-label={t("artist.weekdays_summary", {
          name,
          day: names[best],
          share: formatPercent(shares[best] ?? 0),
        })}>
        {shares.map((share, i) => (
          <span key={names[i]} className={s.weekday}>
            <span className={clsx("tn", s.weekdayvalue, i === best && s.accent)}>
              {formatPercent(share)}
            </span>
            <span
              className={clsx(s.weekdaybar, i === best && s.weekdaybest)}
              style={{ height: Math.round((share / max) * 80) }}
            />
          </span>
        ))}
      </div>
      <div className={clsx("tn", s.weekdaynames)} aria-hidden="true">
        {names.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
    </>
  );
}

export default function ArtistStats({ artistId, stats }: ArtistStatsProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const intervalDetail = useSelector(selectIntervalDetail);
  const followed = useFollowedArtists([stats.artist.id]);
  const playDate = usePlayDate();
  const [allTracks, setAllTracks] = useState(false);

  const changeInterval = (detail: IntervalDetail) => {
    dispatch(setDataInterval(intervalDetailToRedux(detail)));
    persistIntervalDetail(detail);
  };

  const { first, last } = stats.firstLast;
  const [bestPeriod] = stats.bestPeriod;
  const tracks = allTracks
    ? stats.mostListened
    : stats.mostListened.slice(0, TOP_TRACKS);

  return (
    <div className={s.root}>
      <div className={s.topbar}>
        <Link to="/top/artists" className={s.back}>
          <CaretLeft size={20} aria-hidden />
          {t("nav.artists")}
        </Link>
        <IntervalSelector
          variant="inline"
          value={intervalDetail}
          onChange={changeInterval}
        />
      </div>
      <div
        aria-hidden="true"
        className={s.hero}
        style={{ backgroundImage: `url("${getImage(stats.artist)}")` }}
      />
      <section className={s.identity}>
        {stats.artist.genres.length > 0 && (
          <span className="cap">{stats.artist.genres.join(" · ")}</span>
        )}
        <h1 className={clsx("d", s.name)}>
          {stats.artist.name}
          {followed.has(stats.artist.id) && (
            <>
              {" "}
              <FollowedArtistIcon />
            </>
          )}
        </h1>
        <div className={s.buttons}>
          <a
            className={s.pill}
            href={`https://open.spotify.com/artist/${stats.artist.id}`}
            target="_blank"
            rel="noreferrer">
            <SpotifyLogo size={20} weight="fill" aria-hidden />
            {t("artist.open_spotify")}
          </a>
          <ArtistActions artistId={artistId} artistName={stats.artist.name} />
        </div>
      </section>

      <div className={s.columns}>
        <div>
          <Ranking artistId={artistId} stats={stats} />
          <dl className={s.facts}>
            <div className={s.fact}>
              <dt className="cap">{t("artist.first_listen")}</dt>
              <dd className="tn">
                {playDate(first.played_at)}
                <br />
                <span className={s.factdetail}>
                  {[first.track.name, first.track.album?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </dd>
            </div>
            <div className={s.fact}>
              <dt className="cap">{t("artist.last_listen")}</dt>
              <dd className="tn">
                {playDate(last.played_at)}
                <br />
                <span className={s.factdetail}>
                  {[last.track.name, last.track.album?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </dd>
            </div>
            {bestPeriod && (
              <div className={s.fact}>
                <dt className="cap">{t("artist.best_month")}</dt>
                <dd className="tn">
                  {new Intl.DateTimeFormat(getLocale(), {
                    month: "long",
                    year: "numeric",
                  }).format(buildFromDateId(bestPeriod._id))}
                  <br />
                  <span className={s.factdetail}>
                    {t("artist.best_month_detail", {
                      count: bestPeriod.count,
                      plays: formatNumber(bestPeriod.count),
                      share: formatPercent(
                        percentOf(bestPeriod.count, bestPeriod.total),
                      ),
                    })}
                  </span>
                </dd>
              </div>
            )}
          </dl>
          <Section title={t("artist.monthly_rank")}>
            <MonthlyRank artistId={artistId} name={stats.artist.name} />
          </Section>
          <Section title={t("artist.weekdays")}>
            <Weekdays days={stats.weekdayRepartition} name={stats.artist.name} />
          </Section>
        </div>
        <div>
          <Section title={t("artist.most_listened_tracks")} flush>
            {tracks.length === 0 ? (
              <p className={s.muted}>{t("artist.no_listening_in_period")}</p>
            ) : (
              <ol className={s.list}>
                {tracks.map((ml, index) => (
                  <li key={ml.track.id}>
                    <MediaRow
                      rank={index + 1}
                      to={`/song/${ml.track.id}`}
                      image={getImage(ml.track.album)}
                      title={ml.track.name}
                      subtitle={ml.track.album?.name}
                      aside={
                        <span className={s.count}>{formatNumber(ml.count)}</span>
                      }
                    />
                  </li>
                ))}
              </ol>
            )}
            {stats.mostListened.length > TOP_TRACKS && (
              <button
                type="button"
                className={s.toggle}
                onClick={() => setAllTracks(!allTracks)}>
                {allTracks
                  ? t("artist.show_less")
                  : t("artist.show_all", { count: stats.mostListened.length })}
              </button>
            )}
          </Section>
          {stats.albumMostListened.length > 0 && (
            <Section title={t("artist.most_listened_albums")} flush>
              <ol className={s.list}>
                {stats.albumMostListened.map((ml, index) => (
                  <li key={ml.album.id}>
                    <MediaRow
                      rank={index + 1}
                      to={`/album/${ml.album.id}`}
                      image={getImage(ml.album)}
                      title={ml.album.name}
                      subtitle={ml.album.release_date?.slice(0, 4)}
                      aside={
                        <span className={s.count}>{formatNumber(ml.count)}</span>
                      }
                    />
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
