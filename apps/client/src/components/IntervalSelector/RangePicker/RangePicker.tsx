import { useState } from "react";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import {
  LocalizationProvider,
  DateCalendar,
  PickerDayProps,
} from "@mui/x-date-pickers";
import clsx from "clsx";
import { enGB, enUS, fr } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import {
  startOfDay,
  startOfWeek,
  startOfMonth,
  startOfYear,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  endOfDay,
  endOfWeek,
  endOfMonth,
  endOfYear,
  subHours,
} from "date-fns";
import s from "./index.module.css";

interface DayProps {
  value: Range;
  date: Date;
  hovering: Date | undefined;
  onHover: (date: Date | undefined) => void;
  onClick: (date: Date) => void;
  outsideCurrentMonth: boolean;
}

export type Range = [Date | undefined, Date | undefined];

function Day({
  date,
  onClick,
  value,
  hovering,
  onHover,
  outsideCurrentMonth,
}: DayProps) {
  const [start, end] = value;

  const hasNoValue = !start && !end;
  const hasBothValue = start && end;
  const isBeingHovered = hovering && hovering.getTime() === date.getTime();
  const isBetweenBothValues =
    hasBothValue &&
    date.getTime() >= start.getTime() &&
    date.getTime() <= end.getTime();
  const isBetweenStartAndHover =
    (start &&
      hovering &&
      start.getTime() <= date.getTime() &&
      date.getTime() <= hovering.getTime()) ||
    (start &&
      hovering &&
      start.getTime() >= date.getTime() &&
      date.getTime() >= hovering.getTime());
  const isStart = start && start.getTime() === date.getTime();
  const isEnd = end && end.getTime() === date.getTime();
  const isBeforeStart = start && start.getTime() > date.getTime();
  const isAfterStart = start && start.getTime() < date.getTime();
  const hoveringIsBeforeStart =
    hovering && start && hovering.getTime() <= start.getTime();
  const hoveringIsAfterStart =
    hovering && start && hovering.getTime() >= start.getTime();

  return (
    <button
      type="button"
      onClick={() => onClick(date)}
      onMouseEnter={() => onHover(date)}
      className={clsx("no-button", s.day, {
        [s.outside]: outsideCurrentMonth,
        [s.edge]: Boolean(isStart || isEnd),
        [s.lonelyHovered]:
          isBeingHovered &&
          (hasNoValue || (hasBothValue && !isBetweenBothValues)),
        [s.hovering]: isBeingHovered,
        [s.between]:
          isBetweenBothValues || (!hasBothValue && isBetweenStartAndHover),
        [s.start]:
          (hasBothValue && isStart) ||
          (!hasBothValue && isBeingHovered && isBeforeStart) ||
          (!hasBothValue && isStart && hoveringIsAfterStart),
        [s.end]:
          (hasBothValue && isEnd) ||
          (!hasBothValue && isBeingHovered && isAfterStart) ||
          (!hasBothValue && isStart && hoveringIsBeforeStart),
      })}>
      {date.getDate()}
    </button>
  );
}

interface DayWrapperAdditionalProps {
  internSetValue: (newValue: Date) => void;
  rangeValue: Range;
  hover: Date;
  setHover: (newHover: Date | undefined) => void;
}

function DayWrapper({
  day,
  internSetValue,
  rangeValue,
  setHover,
  hover,
  outsideCurrentMonth,
}: PickerDayProps & DayWrapperAdditionalProps) {
  return (
    <Day
      key={day.getTime()}
      outsideCurrentMonth={outsideCurrentMonth ?? false}
      onClick={internSetValue}
      value={rangeValue}
      onHover={setHover}
      hovering={hover}
      date={day}
    />
  );
}

const presets: Array<{
  /** Translation key, resolved at render time */
  labelKey: string;
  create: () => [start: Date, end: Date];
}> = [
    {
      labelKey: "intervals.range_presets.previous_day",
      create: () => {
        const startOfLastDay = startOfDay(subDays(new Date(), 1));
        return [startOfLastDay, endOfDay(startOfLastDay)];
      },
    },
    {
      labelKey: "intervals.range_presets.previous_week",
      create: () => {
        const startOfLastWeek = startOfWeek(subWeeks(new Date(), 1));
        return [startOfLastWeek, endOfWeek(startOfLastWeek)];
      },
    },
    {
      labelKey: "intervals.range_presets.previous_month",
      create: () => {
        const startOfLastMonth = startOfMonth(subMonths(new Date(), 1));
        return [startOfLastMonth, endOfMonth(startOfLastMonth)];
      },
    },
    {
      labelKey: "intervals.range_presets.previous_year",
      create: () => {
        const startOfLastYear = startOfYear(subYears(new Date(), 1));
        return [startOfLastYear, endOfYear(startOfLastYear)];
      },
    },
    {
      labelKey: "intervals.range_presets.last_24_hours",
      create: () => [subHours(new Date(), 24), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_7_days",
      create: () => [subDays(new Date(), 7), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_month",
      create: () => [subMonths(new Date(), 1), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_3_months",
      create: () => [subMonths(new Date(), 3), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_year",
      create: () => [subYears(new Date(), 1), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_2_years",
      create: () => [subYears(new Date(), 2), new Date()],
    },
    {
      labelKey: "intervals.range_presets.last_10_years",
      create: () => [subYears(new Date(), 10), new Date()],
    },
  ];

interface RangePickerProps {
  value: Range;
  onChange: (newRange: Range) => void;
}

/** date-fns locale of the calendar: app language, browser region for English */
function useCalendarLocale() {
  const { i18n } = useTranslation();
  if (i18n.language === "fr") {
    return fr;
  }
  const regional = navigator.languages?.find((l) => l.startsWith("en-"));
  return regional && regional !== "en-US" ? enGB : enUS;
}

export default function RangePicker({ value, onChange }: RangePickerProps) {
  const { t } = useTranslation();
  const locale = useCalendarLocale();
  const [hover, setHover] = useState<Date | undefined>();

  const internSetValue = (date: Date) => {
    const [first, second] = value;
    if (!first) {
      return onChange([date, undefined]);
    }
    if (first && second) {
      return onChange([date, undefined]);
    }
    if (first.getTime() < date.getTime()) {
      return onChange([first, date]);
    }
    return onChange([date, first]);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={locale}>
      <div className={s.panel}>
        <div className={s.presets}>
          {presets.map((preset) => (
            <button
              type="button"
              key={preset.labelKey}
              className={s.chip}
              onClick={() => onChange(preset.create())}>
              {t(preset.labelKey)}
            </button>
          ))}
        </div>
        <DateCalendar
          classes={{ root: s.calendarRoot }}
          value={null}
          slots={{ day: DayWrapper as any }}
          slotProps={{
            day: { hover, internSetValue, setHover, rangeValue: value } as any,
          }}
        />
      </div>
    </LocalizationProvider>
  );
}
