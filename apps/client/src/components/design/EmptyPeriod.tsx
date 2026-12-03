import clsx from "clsx";
import { isSameDay, subDays } from "date-fns";
import { Trans, useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { api } from "../../services/apis/api";
import { getLocale } from "../../services/date";
import { formatTime } from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import {
  persistIntervalDetail,
  presetIntervals,
} from "../../services/intervals";
import { setDataInterval } from "../../services/redux/modules/user/reducer";
import { selectRawAllInterval } from "../../services/redux/modules/user/selector";
import { intervalDetailToRedux } from "../../services/redux/modules/user/utils";
import { useAppDispatch } from "../../services/redux/tools";
import s from "./empty.module.css";

/** Opens the period selector of the page header */
export function openPeriodSelector() {
  document
    .querySelector<HTMLButtonElement>("[data-period-trigger]")
    ?.click();
}

/** No play on the selected period */
export default function EmptyPeriod() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { interval: all } = useSelector(selectRawAllInterval);
  const last = useAPI(api.getTracks, all.start, all.end, 1, 0);
  const play = last?.[0];

  const showLastWeek = () => {
    const detail = presetIntervals.find((p) => p.name === "Last 7 days");
    if (detail) {
      dispatch(setDataInterval(intervalDetailToRedux(detail)));
      persistIntervalDetail(detail);
    }
  };

  let when = "";
  if (play) {
    const date = new Date(play.played_at);
    const today = new Date();
    if (isSameDay(date, today)) {
      when = t("empty.today_at", { time: formatTime(date) });
    } else if (isSameDay(date, subDays(today, 1))) {
      when = t("empty.yesterday_at", { time: formatTime(date) });
    } else {
      when = new Intl.DateTimeFormat(getLocale(), {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    }
  }

  return (
    <div className={s.root}>
      <span className={clsx("d", s.zero)} aria-hidden="true">
        0
      </span>
      <h2 className={clsx("d", s.title)}>{t("empty.title")}</h2>
      {play && (
        <p className={clsx("tn", s.text)}>
          <Trans
            i18nKey="empty.last_play"
            values={{
              when,
              track: play.track.name,
              artist: play.track.full_artists[0]?.name ?? "",
            }}
            components={{ strong: <span className={s.strong} /> }}
          />
        </p>
      )}
      <div className={s.actions}>
        <button type="button" className={s.primary} onClick={showLastWeek}>
          {t("empty.last_7_days")}
        </button>
        <button
          type="button"
          className={s.secondary}
          onClick={openPeriodSelector}>
          {t("empty.other_period")}
        </button>
      </div>
    </div>
  );
}
