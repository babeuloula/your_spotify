import i18n from "./i18n";
import { Timesplit } from "./types";

export function cloneDate(date: Date) {
  return new Date(date.getTime());
}

export function getAppropriateTimesplitFromRange(start: Date, end: Date) {
  const diff = end.getTime() - start.getTime();
  const days = diff / (1000 * 60 * 60 * 24);
  if (days <= 2) {
    return Timesplit.hour;
  }
  if (days <= 60) {
    return Timesplit.day;
  }
  if (days <= 800) {
    return Timesplit.month;
  }
  return Timesplit.year;
}

let currentUsedDateFormat: string | undefined;

/**
 * Locale used when the date format setting is "default": the app language,
 * refined with the browser regional variant when it matches (e.g. "en-GB"
 * for an "en" app in a British browser, but "fr" for a "fr" app in an
 * American browser).
 */
function getLanguageLocale() {
  const language = i18n.language || "en";
  const browserLocales =
    typeof navigator === "undefined"
      ? []
      : [...(navigator.languages ?? []), navigator.language];
  return (
    browserLocales.find(
      (locale) => locale?.split("-")[0]?.toLowerCase() === language,
    ) ?? language
  );
}

/** Locale used to format dates and numbers throughout the app */
export function getLocale() {
  return currentUsedDateFormat ?? getLanguageLocale();
}

export const DateFormatter = {
  setCurrentUsedDateFormat(format: string) {
    if (format === "default") {
      currentUsedDateFormat = undefined;
    } else {
      currentUsedDateFormat = format;
    }
  },
  fromNumberToHour(hour: number) {
    const d = new Date();
    d.setHours(hour);
    return new Intl.DateTimeFormat(getLocale(), {
      hour: "2-digit",
    }).format(d);
  },
  toMonthStringYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      month: "long",
      year: "numeric",
    }).format(date);
  },
  toHour(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      hour: "2-digit",
    }).format(date);
  },
  toYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      year: "numeric",
    }).format(date);
  },
  toDayMonth(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      day: "2-digit",
      month: "2-digit",
    }).format(date);
  },
  toMonthYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      month: "2-digit",
      year: "numeric",
    }).format(date);
  },
  toDayMonthYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  },
  toHourDayMonthYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      hour: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  },
  toMinuteHourDayMonthYear(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      minute: "2-digit",
      hour: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  },
  toMonthString(date: Date) {
    return new Intl.DateTimeFormat(getLocale(), {
      month: "long",
    }).format(date);
  },
  listenedAt(date: Date) {
    const now = new Date();
    const day = 1000 * 60 * 60 * 24;
    const diff = now.getTime() - date.getTime();
    if (diff < day) {
      return new Intl.DateTimeFormat(getLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    }
    return new Intl.DateTimeFormat(getLocale(), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  },
};

/**
 * Short dates of a period: "2 Dec", "3 Nov – 2 Dec 2026" (year at the end
 * only, unless the period spans several years)
 */
export function formatPeriodRange(start: Date, end: Date, withYear = true) {
  const sameYear = start.getFullYear() === end.getFullYear();
  const format = new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    ...(withYear || !sameYear ? { year: "numeric" } : {}),
  });
  if (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  ) {
    return format.format(start);
  }
  return format.formatRange(start, end);
}

export function intervalToDisplay(start: Date, end: Date) {
  const diff = end.getTime() - start.getTime();
  const days = diff / (1000 * 60 * 60 * 24);

  if (days < 60) {
    return i18n.t("dates.interval", {
      start: DateFormatter.toDayMonthYear(start),
      end: DateFormatter.toDayMonthYear(end),
    });
  }
  return i18n.t("dates.interval", {
    start: DateFormatter.toMonthYear(start),
    end: DateFormatter.toMonthYear(end),
  });
}

export function intervalToHoursAndMinutes(start: Date, end: Date) {
  const minute = 60 * 1000;
  const hour = 60 * minute;
  let diff = end.getTime() - start.getTime();
  const hours = Math.floor(diff / hour);
  diff -= hours * hour;
  const minutes = Math.floor(diff / minute);
  const minutesText = i18n.t("dates.minutes", { count: minutes });
  if (hours === 0) {
    return minutesText;
  }
  return i18n.t("dates.hours_and_minutes", {
    hours: i18n.t("dates.hours", { count: hours }),
    minutes: minutesText,
  });
}

export function intervalToKey(start: Date, end: Date) {
  return `${start.getTime()}-${end.getTime()}`;
}
