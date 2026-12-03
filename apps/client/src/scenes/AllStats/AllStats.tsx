import { useMemo, useState } from "react";
import { Grid } from "@mui/material";
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import clsx from "clsx";
import { differenceInCalendarDays } from "date-fns";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Section from "../../components/design/Section";
import Header from "../../components/Header";
import ArtistListeningRepartition from "../../components/ImplementedCharts/ArtistListeningRepartition";
import AverageNumberArtistPer from "../../components/ImplementedCharts/AverageNumberArtistPer";
import BestArtistsBar from "../../components/ImplementedCharts/BestArtistsBar";
import BestOfHour from "../../components/ImplementedCharts/BestOfHour";
import DifferentArtistListenedPer from "../../components/ImplementedCharts/DifferentArtistListenedPer";
import SongsListenedPer from "../../components/ImplementedCharts/SongsListenedPer";
import TimeListenedPer from "../../components/ImplementedCharts/TimeListenedPer";
import { api } from "../../services/apis/api";
import { getLocale } from "../../services/date";
import {
  formatHoursMinutes,
  formatNumber,
  formatPercent,
  percentOf,
} from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import {
  buildFromDateId,
  buildXYData,
  getLastPeriod,
} from "../../services/stats";
import { DateId, Timesplit } from "../../services/types";
import s from "./index.module.css";

type BucketKind = "hour" | "week" | "month" | "year";

/** How a period is cut for the charts of this page */
function bucketKind(start: Date, end: Date): BucketKind {
  const days = differenceInCalendarDays(end, start) + 1;
  if (days <= 2) {
    return "hour";
  }
  if (days <= 120) {
    return "week";
  }
  if (days <= 3 * 366) {
    return "month";
  }
  return "year";
}

const SPLIT: Record<BucketKind, Timesplit> = {
  hour: Timesplit.hour,
  // Weeks are made of 7 days from the start of the period
  week: Timesplit.day,
  month: Timesplit.month,
  year: Timesplit.year,
};

interface Bucket {
  date: Date;
  values: number[];
}

/** Values of the server split by bucket (days summed by 7 for weeks) */
function toBuckets(
  rows: { _id: DateId | null; values: number[] }[],
  start: Date,
  end: Date,
  kind: BucketKind,
): Bucket[] {
  const dated = rows.flatMap((row) => (row._id ? [{ ...row, _id: row._id }] : []));
  const width = dated[0]?.values.length ?? 1;
  const byTime = new Map(
    dated.map((row) => [buildFromDateId(row._id).getTime(), row.values]),
  );
  // Every bucket of the period, the empty ones included
  const filled = buildXYData(
    dated.map((row) => ({ _id: row._id, value: 0 })),
    start,
    end,
  ).map((point) => ({
    date: point.dateWithPrecision.date,
    values:
      byTime.get(point.dateWithPrecision.date.getTime()) ??
      new Array<number>(width).fill(0),
  }));
  if (kind !== "week") {
    return filled;
  }
  const weeks: Bucket[] = [];
  filled.forEach((day, index) => {
    if (index % 7 === 0) {
      weeks.push({ date: day.date, values: new Array<number>(width).fill(0) });
    }
    const week = weeks[weeks.length - 1]!;
    week.values = week.values.map((value, i) => value + (day.values[i] ?? 0));
  });
  return weeks;
}

function bucketLabel(date: Date, kind: BucketKind) {
  const locale = getLocale();
  if (kind === "hour") {
    return `${date.getHours()} h`;
  }
  if (kind === "week") {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      date,
    );
  }
  if (kind === "month") {
    return new Intl.DateTimeFormat(locale, { month: "short" }).format(date);
  }
  return String(date.getFullYear());
}

function usePeriods() {
  const { interval } = useSelector(selectRawIntervalDetail);
  const startTime = interval.start.getTime();
  const endTime = interval.end.getTime();
  return useMemo(() => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    return {
      start,
      end,
      previous: getLastPeriod(start, end),
      kind: bucketKind(start, end),
    };
  }, [startTime, endTime]);
}

function Skeleton({ height }: { height: number }) {
  return <div className={clsx("sk", s.skeleton)} style={{ height }} />;
}

function TimePerBucket() {
  const { t } = useTranslation();
  const { start, end, previous, kind } = usePeriods();
  const split = SPLIT[kind];
  const current = useAPI(api.timePer, start, end, split);
  const old = useAPI(api.timePer, previous.start, previous.end, split);

  if (!current || !old) {
    return <Skeleton height={150} />;
  }
  const buckets = toBuckets(
    current.map((r) => ({ _id: r._id, values: [r.count] })),
    start,
    end,
    kind,
  );
  const oldBuckets = toBuckets(
    old.map((r) => ({ _id: r._id, values: [r.count] })),
    previous.start,
    previous.end,
    kind,
  );
  const values = buckets.map((b) => b.values[0] ?? 0);
  const oldValues = buckets.map((_, i) => oldBuckets[i]?.values[0] ?? 0);
  const max = Math.max(1, ...values, ...oldValues);
  const best = values.indexOf(Math.max(...values));
  const box = 110;

  return (
    <>
      <div
        role="img"
        className={s.pairs}
        style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        aria-label={t("all_stats.time_summary", {
          date: bucketLabel(buckets[best]!.date, kind),
          value: formatHoursMinutes(values[best] ?? 0),
          old: formatHoursMinutes(oldValues[best] ?? 0),
        })}>
        {buckets.map((bucket, i) => (
          <span key={bucket.date.getTime()} className={s.pair}>
            {buckets.length <= 8 && (
              <span className={clsx("tn", s.pairvalue, i === best && s.accent)}>
                {formatHoursMinutes(values[i] ?? 0)}
              </span>
            )}
            <span className={s.pairbars} style={{ height: box }}>
              <span
                className={s.oldbar}
                style={{ height: ((oldValues[i] ?? 0) / max) * box }}
                title={formatHoursMinutes(oldValues[i] ?? 0)}
              />
              <span
                className={clsx(s.bar, i === best && s.barbest)}
                style={{ height: ((values[i] ?? 0) / max) * box }}
                title={`${bucketLabel(bucket.date, kind)} · ${formatHoursMinutes(values[i] ?? 0)}`}
              />
            </span>
          </span>
        ))}
      </div>
      <div
        className={clsx("tn", s.axis)}
        style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        aria-hidden="true">
        {buckets.map((bucket, i) => (
          <span key={bucket.date.getTime()}>
            {buckets.length <= 8 || i % Math.ceil(buckets.length / 6) === 0
              ? bucketLabel(bucket.date, kind)
              : ""}
          </span>
        ))}
      </div>
      <p className={s.legend}>
        <span className={s.legendswatch} aria-hidden="true" />
        {t("all_stats.previous_legend")}
      </p>
    </>
  );
}

const HEAT_LEVELS = [22, 42, 68, 100];

function Heatmap() {
  const { t } = useTranslation();
  const { start, end } = usePeriods();
  const result = useAPI(api.weekdayHour, start, end);

  if (!result) {
    return <Skeleton height={130} />;
  }
  const grid = Array.from({ length: 7 }, (_row, day) =>
    Array.from(
      { length: 24 },
      (_cell, hour) =>
        result.find((r) => r._id.weekday === day + 1 && r._id.hour === hour)
          ?.count ?? 0,
    ),
  );
  const max = Math.max(1, ...grid.flat());
  const level = (value: number) =>
    value === 0
      ? -1
      : Math.min(HEAT_LEVELS.length - 1, Math.floor((value / max) * HEAT_LEVELS.length));
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(getLocale(), { weekday: "short" }).format(
      new Date(2024, 0, 1 + i),
    ),
  );
  let peak = { day: 0, hour: 0, value: -1 };
  grid.forEach((row, day) =>
    row.forEach((value, hour) => {
      if (value > peak.value) {
        peak = { day, hour, value };
      }
    }),
  );

  return (
    <>
      <div
        role="img"
        className={s.heat}
        aria-label={t("all_stats.heat_summary", {
          day: dayNames[peak.day],
          hour: peak.hour,
        })}>
        {grid.map((row, day) => (
          <div key={dayNames[day]} className={s.heatrow}>
            <span className={clsx("tn", s.heatday)}>{dayNames[day]}</span>
            {row.map((value, hour) => {
              const l = level(value);
              return (
                <span
                  // eslint-disable-next-line react/no-array-index-key
                  key={hour}
                  className={s.cell}
                  title={`${dayNames[day]} ${hour} h · ${formatNumber(value)}`}
                  style={{
                    background:
                      l < 0
                        ? "var(--color-chart-grid)"
                        : `color-mix(in srgb, var(--color-accent) ${HEAT_LEVELS[l]}%, var(--color-bg))`,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className={clsx("tn", s.heataxis)} aria-hidden="true">
        <span />
        <span>0 h</span>
        <span>6 h</span>
        <span>12 h</span>
        <span>18 h</span>
      </div>
      <div className={clsx("tn", s.heatlegend)}>
        {t("all_stats.less")}
        {HEAT_LEVELS.map((pct) => (
          <span
            key={pct}
            aria-hidden="true"
            className={s.swatch}
            style={{
              background: `color-mix(in srgb, var(--color-accent) ${pct}%, var(--color-bg))`,
            }}
          />
        ))}
        {t("all_stats.more")}
        <span className={s.peak}>
          <strong>
            {dayNames[peak.day]} {peak.hour} h
          </strong>{" "}
          {t("all_stats.peak")}
        </span>
      </div>
    </>
  );
}

function Discovery() {
  const { t } = useTranslation();
  const { start, end, kind } = usePeriods();
  const split = SPLIT[kind];
  const total = useAPI(api.discovery, start, end, Timesplit.all);
  const per = useAPI(api.discovery, start, end, split);

  if (!total || !per) {
    return <Skeleton height={150} />;
  }
  const plays = total[0]?.plays ?? 0;
  const firsts = total[0]?.firsts ?? 0;
  const buckets = toBuckets(
    per.map((r) => ({ _id: r._id, values: [r.plays, r.firsts] })),
    start,
    end,
    kind,
  ).filter((bucket) => (bucket.values[0] ?? 0) > 0);
  const shown = buckets.slice(-8);

  return (
    <>
      <div className={clsx("tn", s.big)}>
        <span className={clsx("d", s.bignumber)}>
          {percentOf(firsts, plays)}
          <span className="u">%</span>
        </span>
        <span className={s.bigtext}>{t("all_stats.discovery_text")}</span>
      </div>
      <div
        role="img"
        className={s.rows}
        aria-label={t("all_stats.discovery_summary", {
          values: shown
            .map((b) => formatPercent(percentOf(b.values[1] ?? 0, b.values[0] ?? 0)))
            .join(", "),
        })}>
        {shown.map((bucket) => {
          const share = percentOf(bucket.values[1] ?? 0, bucket.values[0] ?? 0);
          return (
            <span key={bucket.date.getTime()} className={s.row}>
              <span className={clsx("tn", s.rowlabel)}>
                {bucketLabel(bucket.date, kind)}
              </span>
              <span className={s.track}>
                <span className={s.fill} style={{ width: `${share}%` }} />
              </span>
              <span className={clsx("tn", s.rowvalue)}>{formatPercent(share)}</span>
            </span>
          );
        })}
      </div>
    </>
  );
}

function Concentration() {
  const { t } = useTranslation();
  const { start, end } = usePeriods();
  const top = useAPI(api.getBestArtists, start, end, 10, 0);
  const artists = useAPI(api.differentArtistsPer, start, end, Timesplit.all);

  if (!top || !artists) {
    return <Skeleton height={100} />;
  }
  const total = top[0]?.total_duration_ms ?? 0;
  if (total === 0) {
    return null;
  }
  const count = artists[0]?.differents ?? 0;
  const shares = top.map((item) => percentOf(item.duration_ms, total));
  const firstThree = top.slice(0, 3);
  const nextShare = shares.slice(3).reduce((a, b) => a + b, 0);
  const topShare = shares.reduce((a, b) => a + b, 0);
  const restShare = Math.max(0, 100 - topShare);
  const others = Math.max(0, count - top.length);

  return (
    <>
      <div className={clsx("tn", s.big)}>
        <span className={clsx("d", s.bignumber)}>
          {topShare}
          <span className="u">%</span>
        </span>
        <span className={s.bigtext}>
          {t("all_stats.concentration_text", {
            count: top.length,
            total: formatNumber(count),
          })}
        </span>
      </div>
      <div
        role="img"
        className={s.stack}
        aria-label={t("all_stats.concentration_summary", {
          artists: firstThree
            .map((item, i) => `${item.artist.name} ${formatPercent(shares[i] ?? 0)}`)
            .join(", "),
          rest: formatPercent(restShare),
        })}>
        {firstThree.map((item, i) => (
          <span
            key={item.artist.id}
            className={i === 0 ? s.stackfirst : s.stackbase}
            style={{ width: `${shares[i]}%` }}
          />
        ))}
        {nextShare > 0 && (
          <span className={s.stackmuted} style={{ width: `${nextShare}%` }} />
        )}
        <span className={s.stackrest} />
      </div>
      <div className={clsx("tn", s.stacklabels)} aria-hidden="true">
        {firstThree.map((item, i) => (
          <span
            key={item.artist.id}
            className={clsx("tr", i === 0 && s.stackfirstlabel)}
            style={{ width: `${shares[i]}%` }}>
            {item.artist.name}
          </span>
        ))}
        {nextShare > 0 && (
          <span className="tr" style={{ width: `${nextShare}%` }}>
            {t("all_stats.others", { count: Math.max(0, top.length - 3) })}
          </span>
        )}
        <span className={clsx("tr", s.stackrestlabel)}>
          {t("all_stats.others_rest", {
            count: others,
            share: formatPercent(restShare),
          })}
        </span>
      </div>
    </>
  );
}

function AlbumAge() {
  const { t } = useTranslation();
  const { start, end, previous } = usePeriods();
  const current = useAPI(api.albumDateRatio, start, end, Timesplit.all);
  const old = useAPI(api.albumDateRatio, previous.start, previous.end, Timesplit.all);
  const decades = useAPI(api.albumDecades, start, end);

  if (!current || !old || !decades) {
    return <Skeleton height={140} />;
  }
  const average = (rows: typeof current) => {
    const row = rows[0];
    // totalYear is already the average release year
    return row && row.count > 0 ? Math.round(row.totalYear) : null;
  };
  const avg = average(current);
  const avgOld = average(old);
  const total = decades.reduce((acc, d) => acc + d.count, 0);
  // The last three decades, the older ones together
  const lastDecade = Math.max(...decades.map((d) => d._id), 2020);
  const from = lastDecade - 20;
  const groups = [
    {
      label: t("all_stats.before", { year: from }),
      count: decades.filter((d) => d._id < from).reduce((a, d) => a + d.count, 0),
    },
    ...[from, from + 10, from + 20].map((decade) => ({
      label:
        decade === lastDecade
          ? t("all_stats.decade_now", { year: decade })
          : t("all_stats.decade", { from: decade, to: decade + 9 }),
      count: decades.find((d) => d._id === decade)?.count ?? 0,
    })),
  ].filter((group, i) => i > 0 || group.count > 0);
  const maxCount = Math.max(1, ...groups.map((g) => g.count));
  const best = groups.findIndex((g) => g.count === maxCount);

  return (
    <>
      {avg !== null && (
        <div className={clsx("tn", s.big)}>
          <span className={clsx("d", s.bignumber)}>{avg}</span>
          <span className={s.bigtext}>
            {avgOld !== null
              ? t("all_stats.age_text_previous", { year: avgOld })
              : t("all_stats.age_text")}
          </span>
        </div>
      )}
      <div
        role="img"
        className={s.rows}
        aria-label={t("all_stats.decades_summary", {
          values: groups
            .map((g) => `${g.label} ${formatPercent(percentOf(g.count, total))}`)
            .join(", "),
        })}>
        {groups.map((group, i) => (
          <span key={group.label} className={clsx(s.row, s.rowwide)}>
            <span className={clsx("tn", s.rowlabel)}>{group.label}</span>
            <span className={s.track} data-plain>
              <span
                className={clsx(s.fill, i !== best && s.fillbase)}
                style={{ width: `${(group.count / maxCount) * 100}%` }}
              />
            </span>
            <span className={clsx("tn", s.rowvalue)}>
              {formatPercent(percentOf(group.count, total))}
            </span>
          </span>
        ))}
      </div>
    </>
  );
}

const ANCHORS = ["volume", "habits", "discovery", "albums"] as const;

export default function AllStats() {
  const { t } = useTranslation();
  const { kind } = usePeriods();
  const [active, setActive] = useState<(typeof ANCHORS)[number]>("volume");
  const [moreOpen, setMoreOpen] = useState(false);

  const goTo = (anchor: (typeof ANCHORS)[number]) => {
    setActive(anchor);
    document
      .getElementById(`stats-${anchor}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      <Header
        title={t("all_stats.title")}
        below={
          <nav className={s.chips} aria-label={t("all_stats.go_to")}>
            {ANCHORS.map((anchor) => (
              <button
                key={anchor}
                type="button"
                className={clsx(s.chip, active === anchor && s.chipactive)}
                onClick={() => goTo(anchor)}>
                {t(`all_stats.anchors.${anchor}`)}
              </button>
            ))}
          </nav>
        }
      />
      <div className={s.grid}>
        <div id="stats-volume" className={s.anchor}>
          <Section
            title={t(`all_stats.time_per.${kind}`)}
            aside={t("all_stats.unit_hours")}
            className={s.first}>
            <TimePerBucket />
          </Section>
        </div>
        <div id="stats-habits" className={s.anchor}>
          <Section title={t("all_stats.heat_title")} aside={t("all_stats.heat_unit")}>
            <Heatmap />
          </Section>
        </div>
        <div id="stats-discovery" className={s.anchor}>
          <Section
            title={t("all_stats.discovery_title")}
            aside={t(`all_stats.per.${kind}`)}>
            <Discovery />
          </Section>
          <Section title={t("all_stats.concentration_title")}>
            <Concentration />
          </Section>
        </div>
        <div id="stats-albums" className={s.anchor}>
          <Section title={t("all_stats.age_title")}>
            <AlbumAge />
          </Section>
        </div>
      </div>
      <div className={s.morewrap}>
        <button
          type="button"
          className={s.morebutton}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(!moreOpen)}>
          {t("all_stats.more_charts")}
          {moreOpen ? (
            <CaretUp size={16} aria-hidden />
          ) : (
            <CaretDown size={16} aria-hidden />
          )}
        </button>
      </div>
      {moreOpen && (
        <div className={s.legacy}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <TimeListenedPer className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <SongsListenedPer className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <DifferentArtistListenedPer className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <AverageNumberArtistPer className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <BestArtistsBar className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <ArtistListeningRepartition className={s.chart} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <BestOfHour className={s.chart} />
            </Grid>
          </Grid>
        </div>
      )}
    </div>
  );
}
