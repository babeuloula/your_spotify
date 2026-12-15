import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import {
  endOfDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
} from "date-fns";
import {
  formatPeriodRange,
  getAppropriateTimesplitFromRange,
  getLocale,
} from "./date";
import i18n from "./i18n";
import { selectAccounts } from "./redux/modules/admin/selector";
import {
  selectStatsUser,
  selectUser,
} from "./redux/modules/user/selector";
import type { SavedInterval } from "./redux/modules/user/types";
import { LocalStorage } from "./storage";
import { getMinOfArray } from "./tools";
import { Timesplit } from "./types";
import { getFirstListenedAt } from "./user";

// "Now" of the rolling periods: moved forward by refreshNow() (auto refresh),
// stable in between so that the dates keep the same identity across renders
let now = new Date();

/** The current "now" of the periods */
export function getNow() {
  return now;
}

export interface Interval {
  timesplit: Timesplit;
  start: Date;
  end: Date;
}

export interface PresetIntervalDetail {
  type: "preset";
  /** Stable identifier, used in URLs: never translate it */
  name: string;
  /** Translation key of the label displayed to the user */
  labelKey: string;
  unit: string;
  interval: Interval;
  /** Still understood in URLs and storage, but no longer offered */
  legacy?: boolean;
}

export interface CustomIntervalDetail {
  type: "custom";
  name: "custom";
  interval: Interval;
  /** The end follows the current day (saved ranges without an end) */
  untilNow?: boolean;
}

export interface UserBasedIntervalDetails {
  type: "userbased";
  /** Stable identifier, used in URLs: never translate it */
  name: string;
  /** Translation key of the label displayed to the user */
  labelKey: string;
  interval: (user: { firstListenedAt: string } | null) => Interval;
}

export type IntervalDetail =
  | PresetIntervalDetail
  | CustomIntervalDetail
  | UserBasedIntervalDetails;

export type RawIntervalDetail = {
  type: IntervalDetail["type"];
  name: string;
  interval: Interval;
  unit: string;
};

function buildPresetIntervals(date: Date) {
  const startOfToday = startOfDay(date);
  const startOfThisWeek = startOfWeek(date);
  const startOfThisMonth = startOfMonth(date);
  const startOfThisYear = startOfYear(date);
  const startOf7Days = startOfDay(subDays(date, 6));
  const startOf30Days = startOfDay(subDays(date, 29));

  return [
    {
      type: "preset",
      name: "Today",
      labelKey: "intervals.presets.today",
      unit: "day",
      interval: { timesplit: Timesplit.hour, start: startOfToday, end: date },
    },
    {
      type: "preset",
      name: "Last 7 days",
      labelKey: "intervals.presets.last_7_days",
      unit: "period",
      interval: { timesplit: Timesplit.day, start: startOf7Days, end: date },
    },
    {
      type: "preset",
      name: "Last 30 days",
      labelKey: "intervals.presets.last_30_days",
      unit: "period",
      interval: { timesplit: Timesplit.day, start: startOf30Days, end: date },
    },
    {
      type: "preset",
      name: "This year",
      labelKey: "intervals.presets.this_year",
      unit: "year",
      interval: { timesplit: Timesplit.month, start: startOfThisYear, end: date },
    },
    // Replaced by the rolling 7 / 30 days, kept for the existing links
    {
      type: "preset",
      name: "This week",
      labelKey: "intervals.presets.this_week",
      unit: "week",
      interval: { timesplit: Timesplit.day, start: startOfThisWeek, end: date },
      legacy: true,
    },
    {
      type: "preset",
      name: "This month",
      labelKey: "intervals.presets.this_month",
      unit: "month",
      interval: { timesplit: Timesplit.day, start: startOfThisMonth, end: date },
      legacy: true,
    },
  ] as const satisfies PresetIntervalDetail[];
}

export let presetIntervals = buildPresetIntervals(now);

export const userBasedIntervals: UserBasedIntervalDetails[] = [
  {
    type: "userbased",
    name: "All",
    labelKey: "intervals.presets.all",
    interval: (user) => {
      const start = getFirstListenedAt(
        user ? new Date(user.firstListenedAt) : new Date(2010),
      );
      return {
        timesplit: getAppropriateTimesplitFromRange(start, now),
        start,
        end: now,
      };
    },
  },
];

function buildAllIntervals(): Array<
  PresetIntervalDetail | UserBasedIntervalDetails
> {
  return [...presetIntervals, ...userBasedIntervals];
}

export let allIntervals = buildAllIntervals();

function buildOfferedIntervals() {
  return allIntervals.filter(
    (detail) => !(detail.type === "preset" && detail.legacy),
  );
}

/** The periods offered by the period selector */
export let offeredIntervals = buildOfferedIntervals();

/**
 * Moves "now" forward: the rolling periods (today, last 7 days, all...) are
 * rebuilt with new dates, which makes the pages fetch their data again
 */
export function refreshNow(date = new Date()) {
  now = date;
  presetIntervals = buildPresetIntervals(now);
  allIntervals = buildAllIntervals();
  offeredIntervals = buildOfferedIntervals();
}

/** Label of an interval in the current language (resolved at call time) */
export function getIntervalLabel(detail: IntervalDetail) {
  if (detail.type === "custom") {
    return i18n.t("intervals.custom");
  }
  return i18n.t(detail.labelKey);
}

/** Dates of an interval for display, e.g. "3 Nov – 2 Dec 2026" */
export function getIntervalDates(
  detail: IntervalDetail,
  user: { firstListenedAt: string } | null,
  withYear = true,
) {
  if (detail.type === "userbased") {
    const { start } = detail.interval(user);
    return i18n.t("intervals.since_month", {
      date: new Intl.DateTimeFormat(getLocale(), {
        month: "long",
        year: "numeric",
      }).format(start),
    });
  }
  if (detail.type === "preset" && detail.name === "This year") {
    return i18n.t("intervals.since_day", {
      date: formatPeriodRange(detail.interval.start, detail.interval.start, false),
    });
  }
  if (detail.type === "custom" && detail.untilNow) {
    return i18n.t("intervals.since_day", {
      date: formatPeriodRange(detail.interval.start, detail.interval.start, true),
    });
  }
  return formatPeriodRange(detail.interval.start, detail.interval.end, withYear);
}

export function getPresetIndexFromIntervalDetail(
  details: PresetIntervalDetail,
) {
  return presetIntervals.findIndex((v) => v.name === details.name);
}

export function getUserBasedIndexFromIntervalDetail(
  details: UserBasedIntervalDetails,
) {
  return userBasedIntervals.findIndex((v) => v.name === details.name);
}

export function getAllIndexFromIntervalDetail(details: IntervalDetail) {
  return allIntervals.findIndex(
    (v) => v.type === details.type && v.name === details.name,
  );
}

export function optimisticGetIntervalDetailFromName(name: string) {
  return allIntervals.find((inter) => inter.name === name);
}

export function getRawIntervalDetail(
  detail: IntervalDetail,
  user: { firstListenedAt: string } | undefined,
): RawIntervalDetail {
  if (detail.type === "preset") {
    return {
      name: detail.name,
      type: "preset",
      interval: detail.interval,
      unit: detail.unit,
    };
  }
  if (detail.type === "userbased") {
    return {
      name: detail.name,
      type: "userbased",
      interval: detail.interval(user ?? null),
      unit: "period",
    };
  }
  return {
    name: detail.name,
    type: "custom",
    interval: detail.interval,
    unit: "period",
  };
}

export function detailIntervalToQuery(
  interval: IntervalDetail,
  prefix: string,
) {
  if (interval.type === "custom") {
    if (interval.untilNow) {
      // No end: the range always ends today
      return {
        [`${prefix}type`]: "custom",
        [`${prefix}start`]: interval.interval.start.toString(),
      };
    }
    return {
      [`${prefix}type`]: "custom",
      [`${prefix}start`]: interval.interval.start.toString(),
      [`${prefix}end`]: interval.interval.end.toString(),
    };
  }
  return { [`${prefix}name`]: interval.name };
}

export function queryToIntervalDetail(
  urlSearchParams: URLSearchParams,
  prefix: string,
): IntervalDetail {
  let toReturn: IntervalDetail | undefined;
  const [type, start, end, name] = [
    urlSearchParams.get(`${prefix}type`),
    urlSearchParams.get(`${prefix}start`),
    urlSearchParams.get(`${prefix}end`),
    urlSearchParams.get(`${prefix}name`),
  ];
  try {
    if (type === "custom" && start) {
      const detail = customIntervalDetail(
        new Date(start),
        end ? new Date(end) : null,
      );
      if (detail) {
        return detail;
      }
    }
    if (name) {
      toReturn = optimisticGetIntervalDetailFromName(decodeURIComponent(name));
    }
  } catch {
    // Do nothing
  }
  return toReturn ?? presetIntervals[0];
}

export function useQueryToRawIntervalDetail(prefix: string) {
  const [query] = useSearchParams();
  const user = useSelector(selectStatsUser);
  return getRawIntervalDetail(
    queryToIntervalDetail(query, prefix),
    user ?? undefined,
  );
}

export function useOldestListenedAtFromUsers(
  userIds: string[],
  prefix: string,
): RawIntervalDetail {
  const user = useSelector(selectUser);
  const users = useSelector(selectAccounts);
  const [query] = useSearchParams();

  const detail = queryToIntervalDetail(query, prefix);

  const filtered = users.filter((us) =>
    [user?._id, ...userIds].includes(us.id),
  );
  const mins = getMinOfArray(filtered, (item) =>
    new Date(item.firstListenedAt).getTime(),
  );
  const account = filtered[mins?.minIndex ?? 0];
  const accountInterval = getRawIntervalDetail(detail, account);

  if (!account && detail.type === "userbased") {
    return getRawIntervalDetail(presetIntervals[0], undefined);
  }
  return accountInterval;
}

/** Builds a custom interval, `end: null` meaning "until today" */
export function customIntervalDetail(
  start: Date,
  end: Date | null,
): CustomIntervalDetail | undefined {
  const realEnd = end ?? endOfDay(new Date());
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(realEnd.getTime()) ||
    start.getTime() >= realEnd.getTime()
  ) {
    return undefined;
  }
  return {
    type: "custom",
    name: "custom",
    interval: {
      start,
      end: realEnd,
      timesplit: getAppropriateTimesplitFromRange(start, realEnd),
    },
    untilNow: end === null ? true : undefined,
  };
}

export function savedIntervalToDetail(saved: SavedInterval) {
  return customIntervalDetail(
    new Date(saved.start),
    saved.end ? new Date(saved.end) : null,
  );
}

/** The saved range corresponding to the given interval, if any */
export function findSavedInterval(
  detail: IntervalDetail,
  saved: SavedInterval[] | undefined,
) {
  if (detail.type !== "custom" || !saved) {
    return undefined;
  }
  // Compared to the second: URLs and storage drop the milliseconds
  const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);
  const start = toSeconds(detail.interval.start);
  const end = toSeconds(detail.interval.end);
  return saved.find((s) => {
    if (toSeconds(new Date(s.start)) !== start) {
      return false;
    }
    if (s.end === null) {
      return Boolean(detail.untilNow);
    }
    return !detail.untilNow && toSeconds(new Date(s.end)) === end;
  });
}

const SELECTED_INTERVAL_KEY = "selected-interval";

/** Remembers the selected interval across reloads (this browser only) */
export function persistIntervalDetail(detail: IntervalDetail) {
  try {
    LocalStorage.set(
      SELECTED_INTERVAL_KEY,
      new URLSearchParams(detailIntervalToQuery(detail, "")).toString(),
    );
  } catch {
    // Storage unavailable (private mode...): nothing to remember
  }
}

export function getPersistedIntervalDetail(): IntervalDetail | undefined {
  try {
    const stored = LocalStorage.get(SELECTED_INTERVAL_KEY);
    if (!stored) {
      return undefined;
    }
    return queryToIntervalDetail(new URLSearchParams(stored), "");
  } catch {
    return undefined;
  }
}
