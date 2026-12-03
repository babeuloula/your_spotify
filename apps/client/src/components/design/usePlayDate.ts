import { isSameDay, subDays } from "date-fns";
import { useTranslation } from "react-i18next";
import { getLocale } from "../../services/date";
import { formatTime } from "../../services/format";

/** "Today, 07:58", "Yesterday, 23:17", "14 March 2019" (with the time if asked) */
export function usePlayDate() {
  const { t } = useTranslation();
  return (value: string, withTime = false) => {
    const date = new Date(value);
    const today = new Date();
    if (isSameDay(date, today)) {
      return t("artist.today_at", { time: formatTime(date) });
    }
    if (isSameDay(date, subDays(today, 1))) {
      return t("artist.yesterday_at", { time: formatTime(date) });
    }
    const day = new Intl.DateTimeFormat(getLocale(), {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
    return withTime ? `${day}, ${formatTime(date)}` : day;
  };
}
