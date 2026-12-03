import React, { useMemo } from "react";
import clsx from "clsx";
import { differenceInCalendarDays, isSameDay, subDays } from "date-fns";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import BarChart, { Bar } from "../../components/design/BarChart";
import Delta from "../../components/design/Delta";
import Duration from "../../components/design/Duration";
import KeyFigure from "../../components/design/KeyFigure";
import MediaRow from "../../components/design/MediaRow";
import Section from "../../components/design/Section";
import EmptyPeriod from "../../components/design/EmptyPeriod";
import Header from "../../components/Header";
import { api } from "../../services/apis/api";
import { formatPeriodRange, getLocale } from "../../services/date";
import {
  formatHoursMinutes,
  formatNumber,
  formatPercent,
  formatTime,
  percentOf,
} from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { buildXYData, getLastPeriod, getPercentMore } from "../../services/stats";
import { getImage } from "../../services/tools";
import { DateId, Precision, Timesplit } from "../../services/types";
import s from "./index.module.css";

const RECENT_PLAYS = 10;

function useComparedTotals() {
  const { interval } = useSelector(selectRawIntervalDetail);
  const startTime = interval.start.getTime();
  const endTime = interval.end.getTime();
  const previous = useMemo(
    () => getLastPeriod(new Date(startTime), new Date(endTime)),
    [startTime, endTime],
  );

  const time = useAPI(api.timePer, interval.start, interval.end, Timesplit.all);
  const timeOld = useAPI(api.timePer, previous.start, previous.end, Timesplit.all);
  const songs = useAPI(api.songsPer, interval.start, interval.end, Timesplit.all);
  const songsOld = useAPI(
    api.songsPer,
    previous.start,
    previous.end,
    Timesplit.all,
  );
  const artists = useAPI(
    api.differentArtistsPer,
    interval.start,
    interval.end,
    Timesplit.all,
  );
  const artistsOld = useAPI(
    api.differentArtistsPer,
    previous.start,
    previous.end,
    Timesplit.all,
  );

  if (!time || !timeOld || !songs || !songsOld || !artists || !artistsOld) {
    return null;
  }
  return {
    previous,
    time: time[0]?.count ?? 0,
    timeOld: timeOld[0]?.count ?? 0,
    songs: songs[0]?.count ?? 0,
    songsOld: songsOld[0]?.count ?? 0,
    artists: artists[0]?.differents ?? 0,
    artistsOld: artistsOld[0]?.differents ?? 0,
  };
}

/** Axis label of a bucket of the time chart, sparse */
function bucketLabel(date: Date, precision: Precision, index: number, count: number) {
  const locale = getLocale();
  const step = Math.max(1, Math.round(count / 5));
  if (index % step !== 0) {
    return "";
  }
  if (precision === Precision.hour) {
    return `${date.getHours()} h`;
  }
  if (precision === Precision.day) {
    return index === 0 || date.getDate() <= step
      ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date)
      : String(date.getDate());
  }
  if (precision === Precision.month) {
    return new Intl.DateTimeFormat(locale, { month: "short" }).format(date);
  }
  return String(date.getFullYear());
}

function bucketTitle(date: Date, precision: Precision) {
  const locale = getLocale();
  if (precision === Precision.hour) {
    return `${date.getHours()} h`;
  }
  if (precision === Precision.day) {
    return new Intl.DateTimeFormat(locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date);
  }
  if (precision === Precision.month) {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(date);
  }
  return String(date.getFullYear());
}

function TimeChart() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(
    api.timePer,
    interval.start,
    interval.end,
    interval.timesplit,
  );

  if (!result) {
    return <div className={clsx("sk", s.chartskeleton)} style={{ height: 168 }} />;
  }
  const data = buildXYData(
    result.flatMap((r) => (r._id ? [{ _id: r._id as DateId, value: r.count }] : [])),
    interval.start,
    interval.end,
  );
  if (data.length === 0) {
    return null;
  }
  const precision = data[0]!.dateWithPrecision.precision;
  const values = data.map((d) => d.y);
  const max = Math.max(...values);
  const highlight = values.indexOf(max);
  const average = values.reduce((a, b) => a + b, 0) / values.length;
  // The current bucket is not over yet
  const lastIsPartial =
    Math.abs(interval.end.getTime() - Date.now()) < 60 * 60 * 1000 &&
    precision !== Precision.hour;

  const bars: Bar[] = data.map((d, index) => ({
    value: d.y,
    label: bucketLabel(d.dateWithPrecision.date, precision, index, data.length),
    title: `${bucketTitle(d.dateWithPrecision.date, precision)} · ${formatHoursMinutes(d.y)}`,
    muted: lastIsPartial && index === data.length - 1 && index !== highlight,
  }));
  const maxDate = data[highlight]!.dateWithPrecision.date;

  return (
    <BarChart
      bars={bars}
      height={168}
      highlight={highlight}
      annotation={
        <>
          <strong>{formatHoursMinutes(max)}</strong>{" "}
          {bucketTitle(maxDate, precision)}
        </>
      }
      average={{
        value: average,
        label: t("home.average", { value: formatHoursMinutes(average) }),
      }}
      summary={t("home.time_chart_summary", {
        max: formatHoursMinutes(max),
        date: bucketTitle(maxDate, precision),
        average: formatHoursMinutes(average),
      })}
    />
  );
}

function HoursChart() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(api.timePerHourOfDay, interval.start, interval.end);

  if (!result) {
    return <div className={clsx("sk", s.chartskeleton)} style={{ height: 96 }} />;
  }
  const byHour = Array.from({ length: 24 }, (_, hour) =>
    result.find((r) => r._id === hour)?.count ?? 0,
  );
  const total = byHour.reduce((a, b) => a + b, 0);
  const peak = byHour.indexOf(Math.max(...byHour));
  const peakShare = percentOf(byHour[peak] ?? 0, total);

  return (
    <BarChart
      bars={byHour.map((value, hour) => ({
        value,
        label: hour % 6 === 0 ? `${hour} h` : "",
        title: `${hour} h · ${formatPercent(percentOf(value, total))}`,
      }))}
      height={96}
      gap={3}
      highlight={peak}
      annotation={
        <>
          <strong>{peak} h</strong>{" "}
          {t("home.hours_peak", { share: formatPercent(peakShare) })}
        </>
      }
      summary={t("home.hours_summary", {
        hour: peak,
        share: formatPercent(peakShare),
      })}
    />
  );
}

function Leaders() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const artists = useAPI(api.getBestArtists, interval.start, interval.end, 1, 0);
  const songs = useAPI(api.getBestSongs, interval.start, interval.end, 1, 0);

  if (!artists || !songs) {
    return <div className={clsx("sk", s.leaderskeleton)} />;
  }
  const artist = artists[0];
  const song = songs[0];

  return (
    <>
      {artist && (
        <MediaLeader
          to={`/artist/${artist.artist.id}`}
          image={getImage(artist.artist)}
          round
          label={t("home.artist_first")}
          name={artist.artist.name}
          detail={t("home.artist_first_detail", {
            plays: formatNumber(artist.count),
            count: artist.count,
            time: formatHoursMinutes(artist.duration_ms),
            share: formatPercent(
              percentOf(artist.duration_ms, artist.total_duration_ms),
            ),
          })}
        />
      )}
      {song && (
        <MediaLeader
          to={`/song/${song.track.id}`}
          image={getImage(song.album)}
          label={t("home.song_first")}
          name={song.track.name}
          detail={t("home.song_first_detail", {
            artist: song.artist.name,
            plays: formatNumber(song.count),
            count: song.count,
            time: formatHoursMinutes(song.duration_ms),
          })}
        />
      )}
    </>
  );
}

interface MediaLeaderProps {
  to: string;
  image: string;
  round?: boolean;
  label: string;
  name: string;
  detail: string;
}

function MediaLeader({ to, image, round, label, name, detail }: MediaLeaderProps) {
  return (
    <MediaRowLarge to={to} image={image} round={round}>
      <span className="cap">{label}</span>
      <span className={clsx("d tr", s.leadername)}>{name}</span>
      <span className={clsx("tn tr", s.leaderdetail)}>{detail}</span>
    </MediaRowLarge>
  );
}

function MediaRowLarge({
  to,
  image,
  round,
  children,
}: {
  to: string;
  image: string;
  round?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link to={to} className={s.leader}>
      <span
        aria-hidden="true"
        className={clsx(s.leaderimage, round && s.round)}
        style={{ backgroundImage: `url("${image}")` }}
      />
      <span className={s.leadertexts}>{children}</span>
    </Link>
  );
}

function RecentHistory() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const plays = useAPI(api.getTracks, interval.start, interval.end, RECENT_PLAYS, 0);

  if (!plays) {
    return <div className={clsx("sk", s.listskeleton)} />;
  }

  const today = new Date();
  const dayLabel = (date: Date) => {
    const formatted = new Intl.DateTimeFormat(getLocale(), {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date);
    if (isSameDay(date, today)) {
      return t("home.today_day", { date: formatted });
    }
    if (isSameDay(date, subDays(today, 1))) {
      return t("home.yesterday_day", { date: formatted });
    }
    return formatted;
  };

  const groups: { day: string; plays: typeof plays }[] = [];
  plays.forEach((play) => {
    const label = dayLabel(new Date(play.played_at));
    const last = groups[groups.length - 1];
    if (last && last.day === label) {
      last.plays.push(play);
    } else {
      groups.push({ day: label, plays: [play] });
    }
  });

  return (
    <>
      {groups.map((group) => (
        <div key={group.day}>
          <h3 className={clsx("cap", s.day)}>{group.day}</h3>
          <ul className={s.list}>
            {group.plays.map((play) => (
              <li key={play._id}>
                <MediaRow
                  to={`/song/${play.track.id}`}
                  image={getImage(play.track.full_album)}
                  title={play.track.name}
                  subtitle={[
                    play.track.full_artists.map((a) => a.name).join(", "),
                    play.track.full_album?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  aside={formatTime(new Date(play.played_at))}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const totals = useComparedTotals();

  const days = Math.max(
    1,
    differenceInCalendarDays(
      Math.min(interval.end.getTime(), Date.now()),
      interval.start,
    ) + 1,
  );

  const chartTitle = {
    [Timesplit.hour]: t("home.time_per.hour"),
    [Timesplit.day]: t("home.time_per.day"),
    [Timesplit.week]: t("home.time_per.week"),
    [Timesplit.month]: t("home.time_per.month"),
    [Timesplit.year]: t("home.time_per.year"),
    [Timesplit.all]: t("home.time_per.day"),
  }[interval.timesplit];

  let content;
  if (!totals) {
    content = (
      <div className={s.figures} aria-busy="true" aria-label={t("home.loading")}>
        <span className={clsx("sk", s.skcap)} />
        <span className={clsx("sk", s.skhero)} />
        <span className={clsx("sk", s.skline)} />
      </div>
    );
  } else if (totals.time === 0) {
    content = <EmptyPeriod />;
  } else {
    const previousRange = formatPeriodRange(
      totals.previous.start,
      totals.previous.end,
      false,
    );
    content = (
      <>
        <section aria-label={t("home.key_figures")} className={s.figures}>
          <KeyFigure
            size="hero"
            label={t("home.time_listened")}
            value={<Duration ms={totals.time} />}
            detail={
              <>
                <Delta value={getPercentMore(totals.timeOld, totals.time)} />
                {t("home.versus", {
                  range: previousRange,
                  perDay: formatHoursMinutes(totals.time / days),
                })}
              </>
            }
            className={s.herofigure}
          />
          <div className={s.pair}>
            <KeyFigure
              label={t("home.songs_listened")}
              value={formatNumber(totals.songs)}
              detail={<Delta value={getPercentMore(totals.songsOld, totals.songs)} />}
            />
            <KeyFigure
              label={t("home.different_artists")}
              value={formatNumber(totals.artists)}
              detail={
                <Delta value={getPercentMore(totals.artistsOld, totals.artists)} />
              }
            />
          </div>
        </section>
        <div className={s.grid}>
          <Section
            title={chartTitle}
            link={{ label: t("home.all_stats"), to: "/all" }}
            className={s.wide}>
            <TimeChart />
          </Section>
          <Section title={t("home.hours_title")}>
            <HoursChart />
          </Section>
          <Section title={t("home.leaders_title")}>
            <Leaders />
          </Section>
        </div>
        <Section
          title={t("home.recent_title")}
          link={{ label: t("home.see_all"), to: "/history" }}
          flush>
          <RecentHistory />
        </Section>
      </>
    );
  }

  return (
    <div>
      <Header title={t("home.title")} />
      {content}
    </div>
  );
}
