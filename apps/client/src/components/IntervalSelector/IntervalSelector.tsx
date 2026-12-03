import { useRef, useState } from "react";
import { Checkbox, Popover, TextField } from "@mui/material";
import { CaretDown, Check } from "@phosphor-icons/react";
import clsx from "clsx";
import { differenceInCalendarDays, endOfDay, startOfDay } from "date-fns";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import {
  formatPeriodRange,
  getAppropriateTimesplitFromRange,
} from "../../services/date";
import {
  customIntervalDetail,
  findSavedInterval,
  getIntervalDates,
  IntervalDetail,
  offeredIntervals,
  savedIntervalToDetail,
} from "../../services/intervals";
import {
  selectIsPublic,
  selectSavedIntervals,
  selectStatsUser,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { setSavedIntervals } from "../../services/redux/modules/user/thunk";
import {
  MAX_SAVED_INTERVALS,
  SavedInterval,
} from "../../services/redux/modules/user/types";
import { useAppDispatch } from "../../services/redux/tools";
import { useSider } from "../Layout/useSider";
import Sheet, { sheetClasses } from "../ui/Sheet";
import s from "./index.module.css";
import RangePicker from "./RangePicker";
import { Range } from "./RangePicker/RangePicker";
import SavedIntervals, { savedIntervalToText } from "./SavedIntervals";

const MAX_NAME_LENGTH = 50;

function newSavedIntervalId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export type IntervalSelectorVariant =
  /** Large button of the mobile page header */
  | "header"
  /** Outlined button, desktop headers and filters */
  | "compact"
  /** Text button, in the collapsed header */
  | "inline";

interface IntervalSelectorProps {
  value: IntervalDetail;
  onChange: (newDetails: IntervalDetail) => void;
  variant?: IntervalSelectorVariant;
}

/** Label and dates of the selected period */
export function useIntervalLabel(value: IntervalDetail) {
  const { t } = useTranslation();
  const statsUser = useSelector(selectStatsUser);
  const savedIntervals = useSelector(selectSavedIntervals);
  const saved = findSavedInterval(value, savedIntervals);
  const user = statsUser ?? null;

  let label: string;
  if (saved) {
    label = saved.name;
  } else if (value.type === "custom") {
    // The dates say more than "Custom"
    label = getIntervalDates(value, user, false);
  } else {
    label = t(value.labelKey);
  }
  return { label, dates: getIntervalDates(value, user) };
}

export function IntervalSelector({
  value,
  onChange,
  variant = "header",
}: IntervalSelectorProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { siderIsDrawer: mobile } = useSider();
  const user = useSelector(selectUser);
  const statsUser = useSelector(selectStatsUser);
  const isPublic = useSelector(selectIsPublic);
  const savedIntervals = useSelector(selectSavedIntervals);
  const canSave = Boolean(user) && !isPublic;
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [listOpen, setListOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [range, setRange] = useState<Range>([undefined, undefined]);
  const [saveChecked, setSaveChecked] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [untilToday, setUntilToday] = useState(false);

  const { label, dates } = useIntervalLabel(value);
  const currentSaved = findSavedInterval(value, savedIntervals);

  const select = (detail: IntervalDetail) => {
    onChange(detail);
    setListOpen(false);
  };

  const applySaved = (saved: SavedInterval) => {
    const detail = savedIntervalToDetail(saved);
    if (detail) {
      onChange(detail);
    }
    setListOpen(false);
    setCustomOpen(false);
  };

  const openCustom = () => {
    setRange(
      value.type === "custom"
        ? [value.interval.start, value.interval.end]
        : [undefined, undefined],
    );
    setSaveChecked(false);
    setSaveName("");
    setUntilToday(false);
    setListOpen(false);
    setCustomOpen(true);
  };

  const [rangeStart, rangeEnd] = range;
  const days =
    rangeStart && rangeEnd
      ? differenceInCalendarDays(rangeEnd, rangeStart) + 1
      : 0;
  const limitReached = savedIntervals.length >= MAX_SAVED_INTERVALS;
  const wantsSave = canSave && saveChecked;
  const canApply =
    Boolean(rangeStart) &&
    (Boolean(rangeEnd) || (wantsSave && untilToday)) &&
    (!wantsSave || (saveName.trim().length > 0 && !limitReached));

  const apply = () => {
    if (!rangeStart || !canApply) {
      return;
    }
    const end = wantsSave && untilToday ? null : endOfDay(rangeEnd!);
    const detail =
      end === null
        ? customIntervalDetail(startOfDay(rangeStart), null)
        : {
            type: "custom" as const,
            name: "custom" as const,
            interval: {
              start: startOfDay(rangeStart),
              end,
              timesplit: getAppropriateTimesplitFromRange(rangeStart, end),
            },
          };
    if (!detail) {
      return;
    }
    if (wantsSave) {
      const saved: SavedInterval = {
        id: newSavedIntervalId(),
        name: saveName.trim().slice(0, MAX_NAME_LENGTH),
        start: detail.interval.start.toISOString(),
        end: detail.untilNow ? null : detail.interval.end.toISOString(),
      };
      dispatch(setSavedIntervals([...savedIntervals, saved])).catch(
        console.error,
      );
    }
    onChange(detail);
    setCustomOpen(false);
  };

  const deleteSaved = (saved: SavedInterval) => {
    dispatch(
      setSavedIntervals(savedIntervals.filter((i) => i.id !== saved.id)),
    ).catch(console.error);
  };

  const ariaLabel = t("intervals.change", { label, dates });

  let trigger;
  if (variant === "header") {
    trigger = (
      <button
        ref={triggerRef}
        type="button"
        className={s.header}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        data-period-trigger
        onClick={() => setListOpen(true)}>
        <span className={s.headertexts}>
          <span className={clsx("d tr", s.headerlabel)}>{label}</span>
          <span className={clsx("tn tr", s.dates)}>{dates}</span>
        </span>
        <span className={s.icon}>
          <CaretDown size={22} aria-hidden />
        </span>
      </button>
    );
  } else if (variant === "compact") {
    trigger = (
      <button
        ref={triggerRef}
        type="button"
        className={s.compact}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        data-period-trigger
        onClick={() => setListOpen(true)}>
        <span className="tr">{label}</span>
        {/* A custom range already shows its dates as label */}
        {(value.type !== "custom" || currentSaved) && (
          <span className={clsx("tn tr", s.compactdates)}>
            {getIntervalDates(value, statsUser ?? null, false)}
          </span>
        )}
        <CaretDown size={16} aria-hidden />
      </button>
    );
  } else {
    trigger = (
      <button
        ref={triggerRef}
        type="button"
        className={s.inline}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => setListOpen(true)}>
        <span className="tr">{label}</span>
        <CaretDown size={14} aria-hidden />
      </button>
    );
  }

  const options = (
    <>
      {offeredIntervals.map((detail) => {
        const selected =
          !currentSaved &&
          detail.type === value.type &&
          detail.name === value.name;
        return (
          <button
            key={detail.name}
            type="button"
            className={clsx(
              sheetClasses.option,
              selected && sheetClasses.optionSelected,
            )}
            aria-pressed={selected}
            onClick={() => select(detail)}>
            <span>{t(detail.labelKey)}</span>
            <span className={sheetClasses.optionDetail}>
              {getIntervalDates(detail, statsUser ?? null, false)}
              {selected && <Check size={18} weight="bold" aria-hidden />}
            </span>
          </button>
        );
      })}
      {savedIntervals.length > 0 && (
        <>
          <div className={clsx("cap", sheetClasses.sectionLabel)}>
            {t("intervals.saved_title")}
          </div>
          {savedIntervals.map((saved) => {
            const selected = saved.id === currentSaved?.id;
            return (
              <button
                key={saved.id}
                type="button"
                className={clsx(
                  sheetClasses.option,
                  selected && sheetClasses.optionSelected,
                )}
                aria-pressed={selected}
                onClick={() => applySaved(saved)}>
                <span className="tr">{saved.name}</span>
                <span className={sheetClasses.optionDetail}>
                  {savedIntervalToText(saved)}
                  {selected && <Check size={18} weight="bold" aria-hidden />}
                </span>
              </button>
            );
          })}
        </>
      )}
      <div className={s.customwrapper}>
        <button type="button" className={s.secondary} onClick={openCustom}>
          {t("intervals.custom_range")}
        </button>
      </div>
    </>
  );

  return (
    <>
      {trigger}
      {mobile ? (
        <Sheet
          open={listOpen}
          onClose={() => setListOpen(false)}
          title={t("intervals.title")}
          closable>
          {options}
        </Sheet>
      ) : (
        <Popover
          open={listOpen}
          onClose={() => setListOpen(false)}
          anchorEl={triggerRef.current}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}
          slotProps={{
            paper: { className: s.menu, "aria-label": t("intervals.title") },
          }}>
          {options}
        </Popover>
      )}
      <Sheet
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        title={t("intervals.custom_title")}>
        <div className={s.fields}>
          <div className={clsx(s.field, !rangeStart || rangeEnd ? s.fieldactive : undefined)}>
            <span className="cap">{t("intervals.from")}</span>
            <span className={clsx("tn", s.fieldvalue)}>
              {rangeStart ? formatPeriodRange(rangeStart, rangeStart) : "—"}
            </span>
          </div>
          <div className={clsx(s.field, rangeStart && !rangeEnd ? s.fieldactive : undefined)}>
            <span className="cap">{t("intervals.to")}</span>
            <span className={clsx("tn", s.fieldvalue)}>
              {wantsSave && untilToday
                ? t("intervals.saved.until_today")
                : rangeEnd
                  ? formatPeriodRange(rangeEnd, rangeEnd)
                  : "—"}
            </span>
          </div>
        </div>
        <RangePicker value={range} onChange={setRange} />
        {canSave && (
          <div className={s.save}>
            <label className={s.checkrow}>
              <Checkbox
                checked={saveChecked}
                onChange={(ev) => setSaveChecked(ev.target.checked)}
              />
              {t("intervals.save_toggle")}
            </label>
            {saveChecked && (
              <div className={s.saveform}>
                <TextField
                  size="small"
                  fullWidth
                  label={t("intervals.saved.name_label")}
                  placeholder={t("intervals.saved.name_placeholder")}
                  value={saveName}
                  onChange={(ev) => setSaveName(ev.target.value)}
                  slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
                />
                <label className={s.checkrow}>
                  <Checkbox
                    checked={untilToday}
                    onChange={(ev) => setUntilToday(ev.target.checked)}
                  />
                  {t("intervals.saved.until_today")}
                </label>
                {limitReached && (
                  <span className={s.hint}>
                    {t("intervals.saved.limit_reached", {
                      count: MAX_SAVED_INTERVALS,
                    })}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
        <div className={s.actions}>
          <button
            type="button"
            className={s.secondary}
            onClick={() => setCustomOpen(false)}>
            {t("intervals.cancel")}
          </button>
          <button
            type="button"
            className={s.primary}
            disabled={!canApply}
            onClick={apply}>
            {days > 0 && !(wantsSave && untilToday)
              ? t("intervals.apply_days", { count: days })
              : t("intervals.custom_dialog.apply")}
          </button>
        </div>
        {canSave && savedIntervals.length > 0 && (
          <div className={s.manage}>
            <SavedIntervals
              savedIntervals={savedIntervals}
              selectedId={currentSaved?.id}
              onSelect={applySaved}
              onDelete={deleteSaved}
            />
          </div>
        )}
      </Sheet>
    </>
  );
}
