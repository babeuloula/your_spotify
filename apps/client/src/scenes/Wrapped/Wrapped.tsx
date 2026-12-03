import { Chip } from "@mui/material";
import { Fragment, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useParams } from "react-router-dom";

import Header from "../../components/Header";
import IdealImage from "../../components/IdealImage";
import InlineAlbum from "../../components/InlineAlbum";
import InlineArtist from "../../components/InlineArtist";
import InlineTrack from "../../components/InlineTrack";
import Loader from "../../components/Loader";
import Text from "../../components/Text";
import { api } from "../../services/apis/api";
import { DateFormatter, getLocale } from "../../services/date";
import { useAPI, useNavigateAndSearch } from "../../services/hooks/hooks";
import {
  selectStatMeasurement,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { formatListeningDuration } from "../../services/stats";
import { Artist } from "../../services/types";
import {
  WrappedData,
  getDefaultWrappedYear,
  getWrappedYears,
} from "../../services/wrapped";
import WrappedSlide, { WrappedStat } from "./WrappedSlide";
import Duration from "../../components/design/Duration";
import { formatNumber } from "../../services/format";
import WrappedStory from "./WrappedStory";
import WrappedTopList from "./WrappedTopList";

import s from "./index.module.css";

interface Bucket {
  count: number;
  duration_ms: number;
}

// Inline links take the size of the text they are in
const inherit = {
  element: "span",
  size: "normal",
  style: { fontSize: "inherit" },
} as const;

function joinArtists(artists: Artist[]) {
  return artists.map((artist, index) => (
    <Fragment key={artist.id}>
      {index > 0 && ", "}
      <InlineArtist artist={artist} {...inherit} />
    </Fragment>
  ));
}

function getMax<T extends Bucket>(items: T[], key: keyof Bucket) {
  return items.reduce<T | undefined>(
    (best, item) => (!best || item[key] > best[key] ? item : best),
    undefined,
  );
}

interface WrappedContentProps {
  data: WrappedData;
  years: number[];
  onYearChange: (year: number) => void;
}

function WrappedContent({ data, years, onYearChange }: WrappedContentProps) {
  const { t } = useTranslation();
  const metric = useSelector(selectStatMeasurement);
  const key: keyof Bucket = metric === "duration" ? "duration_ms" : "count";
  const { year, summary } = data;

  const formatValue = (bucket: Bucket) =>
    metric === "duration"
      ? formatListeningDuration(bucket.duration_ms)
      : t("wrapped.plays", { count: bucket.count });

  const percent = (part: number, total: number) =>
    total > 0 ? Math.round((part / total) * 100) : 0;

  const [topGenre] = data.topGenres;
  const bestMonth = getMax(data.months, key);
  const bestWeekday = getMax(data.weekdays, key);
  const bestHour = getMax(data.hours, key);
  const maxMonth = bestMonth?.[key] ?? 0;
  const monthName = (month: number) =>
    DateFormatter.toMonthString(new Date(year, month - 1, 1));
  // January 1st 2023 was a Sunday, weekday 1 is Sunday
  const weekdayName = (weekday: number) => {
    const name = new Intl.DateTimeFormat(getLocale(), {
      weekday: "long",
    }).format(new Date(2023, 0, weekday));
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const shortMonthName = (month: number) =>
    new Intl.DateTimeFormat(getLocale(), { month: "short" }).format(
      new Date(year, month - 1, 1),
    );

  const stats: { value: ReactNode; label: string }[] = [
    {
      value: formatNumber(summary.tracks),
      label: t("wrapped.numbers.tracks", { count: summary.tracks }),
    },
    {
      value: formatNumber(summary.artists),
      label: t("wrapped.numbers.artists", { count: summary.artists }),
    },
    {
      value: formatNumber(summary.albums),
      label: t("wrapped.numbers.albums", { count: summary.albums }),
    },
    {
      value: formatNumber(summary.days),
      label: t("wrapped.numbers.days", { count: summary.days }),
    },
  ];

  return (
    <WrappedStory year={year} years={years} onYearChange={onYearChange}>
      <WrappedSlide
        className={s.hero}
        kicker={t("wrapped.intro.kicker", { year })}
        title={t("wrapped.intro.title", { year })}>
        <div className={s.stats}>
          <WrappedStat
            value={<Duration ms={summary.duration_ms} />}
            label={t("wrapped.intro.time")}
          />
          <WrappedStat
            value={formatNumber(summary.count)}
            label={t("wrapped.intro.plays", { count: summary.count })}
          />
        </div>
        {year === new Date().getFullYear() && (
          <Text element="div" size="normal" greyed>
            {t("wrapped.intro.so_far")}
          </Text>
        )}
      </WrappedSlide>

      <WrappedSlide
        kicker={t("wrapped.numbers.kicker")}
        title={t("wrapped.numbers.title")}>
        <div className={s.stats}>
          {stats.map((stat) => (
            <WrappedStat
              key={stat.label}
              value={stat.value}
              label={stat.label}
            />
          ))}
        </div>
      </WrappedSlide>

      <WrappedSlide
        kicker={t("wrapped.top_artists.kicker")}
        title={t("wrapped.top_artists.title")}>
        <WrappedTopList
          items={data.topArtists.map((item) => ({
            key: item.artist.id,
            images: item.artist.images,
            title: <InlineArtist artist={item.artist} {...inherit} />,
            value: formatValue(item),
          }))}
        />
      </WrappedSlide>

      <WrappedSlide
        kicker={t("wrapped.top_tracks.kicker")}
        title={t("wrapped.top_tracks.title")}>
        <WrappedTopList
          items={data.topTracks.map((item) => ({
            key: item.track.id,
            images: item.album.images,
            title: <InlineTrack track={item.track} {...inherit} />,
            subtitle: joinArtists(item.track_artists),
            value: formatValue(item),
          }))}
        />
      </WrappedSlide>

      <WrappedSlide
        kicker={t("wrapped.top_albums.kicker")}
        title={t("wrapped.top_albums.title")}>
        <WrappedTopList
          items={data.topAlbums.map((item) => ({
            key: item.album.id,
            images: item.album.images,
            title: <InlineAlbum album={item.album} {...inherit} />,
            subtitle: joinArtists(item.album_artists),
            value: formatValue(item),
          }))}
        />
      </WrappedSlide>

      {topGenre && (
        <WrappedSlide
          kicker={t("wrapped.top_genres.kicker")}
          title={t("wrapped.top_genres.title", { genre: topGenre.genre })}>
          <div className={s.genres}>
            {data.topGenres.map((item, index) => (
              <Chip
                key={item.genre}
                color={index === 0 ? "primary" : "default"}
                label={t("wrapped.top_genres.item", {
                  genre: item.genre,
                  percent: percent(
                    item[key],
                    key === "count" ? item.total_count : item.total_duration_ms,
                  ),
                })}
              />
            ))}
          </div>
        </WrappedSlide>
      )}

      {bestMonth && (
        <WrappedSlide
          kicker={t("wrapped.rhythm.kicker")}
          title={t("wrapped.rhythm.title", {
            month: monthName(bestMonth.month),
          })}>
          <div className={s.months}>
            {Array.from({ length: 12 }, (_, index) => {
              const month = data.months.find((m) => m.month === index + 1);
              const value = month?.[key] ?? 0;
              const label = formatValue(month ?? { count: 0, duration_ms: 0 });
              return (
                <div
                  key={index}
                  className={s.month}
                  title={`${monthName(index + 1)} · ${label}`}>
                  <div className={s.monthbarholder}>
                    <div
                      className={s.monthbar}
                      data-best={month === bestMonth}
                      style={{
                        height: `${maxMonth > 0 ? (value / maxMonth) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <Text element="div" size="small" greyed>
                    {shortMonthName(index + 1)}
                  </Text>
                </div>
              );
            })}
          </div>
          <div className={s.stats}>
            {bestWeekday && (
              <WrappedStat
                value={weekdayName(bestWeekday.weekday)}
                label={t("wrapped.rhythm.weekday")}
              />
            )}
            {bestHour && (
              <WrappedStat
                value={t("wrapped.rhythm.hour_value", {
                  hour: DateFormatter.fromNumberToHour(bestHour.hour),
                })}
                label={t("wrapped.rhythm.hour")}
              />
            )}
          </div>
        </WrappedSlide>
      )}

      {data.longestSession && (
        <WrappedSlide
          kicker={t("wrapped.session.kicker")}
          title={formatListeningDuration(data.longestSession.sessionLength)}>
          <Text element="div" size="big">
            {t("wrapped.session.text", {
              count: data.longestSession.count,
              date: DateFormatter.toDayMonthYear(
                new Date(data.longestSession.start),
              ),
            })}
          </Text>
        </WrappedSlide>
      )}

      {data.firstTrack && (
        <WrappedSlide kicker={t("wrapped.first_track.kicker", { year })}>
          <div className={s.feature}>
            <IdealImage
              images={data.firstTrack.album.images}
              size={120}
              className={s.topcover}
            />
            <div className={s.topfirsttexts}>
              <Text element="div" size="huge" weight="bold" className="otext">
                <InlineTrack track={data.firstTrack.track} {...inherit} />
              </Text>
              <Text element="div" size="normal" greyed className="otext">
                {joinArtists(data.firstTrack.artists)}
              </Text>
              <Text element="div" size="normal" className={s.accent}>
                {t("wrapped.first_track.text", {
                  date: DateFormatter.toMinuteHourDayMonthYear(
                    new Date(data.firstTrack.played_at),
                  ),
                })}
              </Text>
            </div>
          </div>
        </WrappedSlide>
      )}

      <WrappedSlide
        kicker={t("wrapped.discoveries.kicker")}
        title={t("wrapped.discoveries.title", {
          count: data.discoveries.count,
        })}>
        {data.firstYear && (
          <Text element="div" size="normal" greyed>
            {t("wrapped.discoveries.first_year")}
          </Text>
        )}
        {data.discoveries.top && (
          <div className={s.feature}>
            <IdealImage
              images={data.discoveries.top.artist.images}
              size={120}
              className={s.topcover}
            />
            <div className={s.topfirsttexts}>
              <Text element="div" size="normal" greyed>
                {t("wrapped.discoveries.best")}
              </Text>
              <Text element="div" size="huge" weight="bold" className="otext">
                <InlineArtist
                  artist={data.discoveries.top.artist}
                  {...inherit}
                />
              </Text>
              <Text element="div" size="normal" className={s.accent}>
                {formatValue(data.discoveries.top)}
              </Text>
            </div>
          </div>
        )}
      </WrappedSlide>
    </WrappedStory>
  );
}

export default function Wrapped() {
  const { t } = useTranslation();
  const params = useParams();
  const navigate = useNavigateAndSearch();
  const user = useSelector(selectUser);
  const years = getWrappedYears(user?.firstListenedAt);
  const paramYear = Number(params.year);
  const year = years.includes(paramYear)
    ? paramYear
    : getDefaultWrappedYear(user?.firstListenedAt);
  const data = useAPI(api.getWrapped, year);

  return (
    <div>
      <Header title={t("wrapped.title")} hideInterval />
      <div className={s.content}>
        {!data && <Loader className={s.loader} text={t("wrapped.loading")} />}
        {data && data.year === year && data.summary.count === 0 && (
          <Text element="div" size="normal">
            {t("wrapped.empty", { year })}
          </Text>
        )}
        {data && data.year === year && data.summary.count > 0 && (
          <WrappedContent
            data={data}
            years={years}
            onYearChange={(y) => navigate(`/wrapped/${y}`, {})}
          />
        )}
      </div>
    </div>
  );
}
