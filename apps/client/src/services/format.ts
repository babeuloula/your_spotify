// Number and duration formats of the design: thin spaces between thousands,
// durations in hours and minutes ("9 h 47"), never in days.
import { getLocale } from "./date";
import i18n from "./i18n";

const MINUTE_MS = 60 * 1000;

export function formatNumber(value: number) {
  return new Intl.NumberFormat(getLocale()).format(value);
}

/** Percentage of a total, rounded, without the % sign */
export function percentOf(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

export function formatPercent(value: number) {
  return i18n.t("format.percent", { value: formatNumber(value) });
}

/** Hours and minutes of a duration */
export function durationParts(ms: number) {
  const totalMinutes = Math.floor(Math.max(0, ms) / MINUTE_MS);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

/** "47 min", "9 h 47" */
export function formatHoursMinutes(ms: number) {
  const { hours, minutes } = durationParts(ms);
  if (hours === 0) {
    return i18n.t("format.minutes", { minutes });
  }
  return i18n.t("format.hours_minutes", {
    hours: formatNumber(hours),
    minutes: String(minutes).padStart(2, "0"),
  });
}

/** "16:42" */
export function formatTime(date: Date) {
  return new Intl.DateTimeFormat(getLocale(), {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Length of a song: "3:29" */
export function formatTrackLength(ms: number) {
  const totalSeconds = Math.round(Math.max(0, ms) / 1000);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${Math.floor(totalSeconds / 60)}:${seconds}`;
}
