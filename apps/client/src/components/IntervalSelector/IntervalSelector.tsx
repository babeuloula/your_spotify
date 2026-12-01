import {
  Bookmark,
  BookmarkBorder,
  Settings,
  SettingsOutlined,
} from "@mui/icons-material";
import {
  SelectProps,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  ListSubheader,
  Menu,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  TextField,
  Tooltip,
} from "@mui/material";
import React, { useState } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { endOfDay, startOfDay } from "date-fns";
import {
  DateFormatter,
  getAppropriateTimesplitFromRange,
  intervalToDisplay,
} from "../../services/date";
import { useMobile } from "../../services/hooks/hooks";
import {
  allIntervals,
  customIntervalDetail,
  findSavedInterval,
  getAllIndexFromIntervalDetail,
  IntervalDetail,
  savedIntervalToDetail,
} from "../../services/intervals";
import {
  selectIsPublic,
  selectSavedIntervals,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { setSavedIntervals } from "../../services/redux/modules/user/thunk";
import {
  MAX_SAVED_INTERVALS,
  SavedInterval,
} from "../../services/redux/modules/user/types";
import { useAppDispatch } from "../../services/redux/tools";
import Dialog from "../Dialog";
import Text from "../Text";
import s from "./index.module.css";
import RangePicker from "./RangePicker";
import { Range } from "./RangePicker/RangePicker";
import SavedIntervals, { savedIntervalToText } from "./SavedIntervals";

const MAX_NAME_LENGTH = 50;

function newSavedIntervalId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

interface IntervalSelectorProps {
  value: IntervalDetail;
  onChange: (newDetails: IntervalDetail) => void;
  selectType?: SelectProps["variant"];
  forceTiny?: boolean;
}

export function IntervalSelector({
  value,
  onChange,
  selectType,
  forceTiny,
}: IntervalSelectorProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const upmd = !useMobile()[1] && !forceTiny;
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);
  const savedIntervals = useSelector(selectSavedIntervals);
  const canSave = Boolean(user) && !isPublic;
  const [open, setOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [customIntervalDate, setCustomIntervalDate] = useState<Range>([
    undefined,
    undefined,
  ]);
  const [saveName, setSaveName] = useState("");
  const [untilToday, setUntilToday] = useState(false);

  const existingInterval = getAllIndexFromIntervalDetail(value);
  const currentSaved = findSavedInterval(value, savedIntervals);

  const openDialog = () => {
    if (value.type === "custom") {
      setCustomIntervalDate([value.interval.start, value.interval.end]);
    }
    setOpen(true);
  };

  const internOnChange = (index: number) => {
    if (index === -1) {
      openDialog();
    } else {
      const interval = allIntervals[index];
      if (!interval) {
        return;
      }
      onChange(interval);
    }
  };

  const applySaved = (saved: SavedInterval) => {
    const detail = savedIntervalToDetail(saved);
    if (detail) {
      onChange(detail);
    }
    setMenuAnchor(null);
    setOpen(false);
  };

  const deleteSaved = (saved: SavedInterval) => {
    dispatch(
      setSavedIntervals(savedIntervals.filter((i) => i.id !== saved.id)),
    ).catch(console.error);
  };

  let content: React.ReactNode;

  if (!upmd) {
    let selectValue = "custom";
    if (existingInterval !== -1) {
      selectValue = String(existingInterval);
    } else if (currentSaved) {
      selectValue = `saved:${currentSaved.id}`;
    }
    content = (
      <Select
        variant={selectType}
        value={selectValue}
        onChange={(ev) => {
          const newValue = ev.target.value;
          if (newValue.startsWith("saved:")) {
            const saved = savedIntervals.find(
              (i) => `saved:${i.id}` === newValue,
            );
            if (saved) {
              applySaved(saved);
            }
          } else if (newValue !== "custom") {
            internOnChange(Number(newValue));
          }
        }}>
        {allIntervals.map((inter, index) => (
          <MenuItem key={inter.name} value={String(index)}>
            {t(inter.labelKey)}
          </MenuItem>
        ))}
        {savedIntervals.length > 0 && (
          <ListSubheader>{t("intervals.saved.title")}</ListSubheader>
        )}
        {savedIntervals.map((saved) => (
          <MenuItem key={saved.id} value={`saved:${saved.id}`}>
            {saved.name}
          </MenuItem>
        ))}
        <MenuItem value="custom" onClick={openDialog}>
          {t("intervals.custom")}
        </MenuItem>
      </Select>
    );
  } else {
    let currentLabel: string | undefined;
    if (currentSaved) {
      currentLabel = currentSaved.name;
    } else if (value.type === "custom") {
      currentLabel = value.untilNow
        ? t("intervals.saved.since", {
            start: DateFormatter.toDayMonthYear(value.interval.start),
          })
        : intervalToDisplay(value.interval.start, value.interval.end);
    }
    content = (
      <div className={s.radiogroup}>
        <RadioGroup
          row
          value={existingInterval}
          onChange={(ev) =>
            internOnChange(ev.target.value as unknown as number)
          }
          name="interval radio group">
          {allIntervals.map((inter, index) => (
            <FormControlLabel
              key={inter.name}
              value={index}
              control={<Radio />}
              label={<Text size="normal">{t(inter.labelKey)}</Text>}
            />
          ))}
        </RadioGroup>
        {currentLabel && (
          <Text size="small" greyed className={s.current}>
            {currentLabel}
          </Text>
        )}
        {savedIntervals.length > 0 && (
          <Tooltip title={t("intervals.saved.menu")}>
            <IconButton
              size="small"
              aria-label={t("intervals.saved.menu")}
              onClick={(ev) => setMenuAnchor(ev.currentTarget)}>
              {currentSaved ? <Bookmark /> : <BookmarkBorder />}
            </IconButton>
          </Tooltip>
        )}
        <IconButton
          size="small"
          aria-label={t("intervals.custom_dialog.title")}
          onClick={openDialog}>
          {existingInterval === -1 ? <Settings /> : <SettingsOutlined />}
        </IconButton>
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}>
          {savedIntervals.map((saved) => (
            <MenuItem
              key={saved.id}
              selected={saved.id === currentSaved?.id}
              onClick={() => applySaved(saved)}>
              <div className={s.menuitem}>
                <Text size="normal">{saved.name}</Text>
                <Text size="small" greyed>
                  {savedIntervalToText(saved)}
                </Text>
              </div>
            </MenuItem>
          ))}
        </Menu>
      </div>
    );
  }

  const goodRange = Boolean(customIntervalDate[0] && customIntervalDate[1]);

  const setCustom = () => {
    const [start, end] = customIntervalDate;
    if (!start || !end) {
      return;
    }
    onChange({
      type: "custom",
      name: "custom",
      interval: {
        start: startOfDay(start),
        end: endOfDay(end),
        timesplit: getAppropriateTimesplitFromRange(start, end),
      },
    });
    setOpen(false);
  };

  const [rangeStart, rangeEnd] = customIntervalDate;
  const toSave = rangeStart
    ? customIntervalDetail(
        startOfDay(rangeStart),
        untilToday ? null : rangeEnd ? endOfDay(rangeEnd) : null,
      )
    : undefined;
  const limitReached = savedIntervals.length >= MAX_SAVED_INTERVALS;
  const canSubmitSave =
    Boolean(toSave) &&
    (untilToday || Boolean(rangeEnd)) &&
    saveName.trim().length > 0 &&
    !limitReached;

  const save = () => {
    if (!toSave || !canSubmitSave) {
      return;
    }
    const saved: SavedInterval = {
      id: newSavedIntervalId(),
      name: saveName.trim().slice(0, MAX_NAME_LENGTH),
      start: toSave.interval.start.toISOString(),
      end: toSave.untilNow ? null : toSave.interval.end.toISOString(),
    };
    dispatch(setSavedIntervals([...savedIntervals, saved])).catch(
      console.error,
    );
    onChange(toSave);
    setSaveName("");
    setUntilToday(false);
    setOpen(false);
  };

  return (
    <>
      {content}
      <Dialog
        title={t("intervals.custom_dialog.title")}
        open={open}
        onClose={() => setOpen(false)}>
        <div className={s.dialogcontent}>
          <RangePicker
            value={customIntervalDate}
            onChange={setCustomIntervalDate}
          />
          <Button variant="contained" onClick={setCustom} disabled={!goodRange}>
            {t("intervals.custom_dialog.apply")}
          </Button>
          {canSave && (
            <>
              <Divider flexItem className={s.divider} />
              <div className={s.saveform}>
                <Text size="normal" weight="bold">
                  {t("intervals.saved.save_title")}
                </Text>
                <div className={s.saverow}>
                  <TextField
                    size="small"
                    label={t("intervals.saved.name_label")}
                    placeholder={t("intervals.saved.name_placeholder")}
                    value={saveName}
                    onChange={(ev) => setSaveName(ev.target.value)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter") {
                        save();
                      }
                    }}
                    slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={untilToday}
                        onChange={(ev) => setUntilToday(ev.target.checked)}
                      />
                    }
                    label={t("intervals.saved.until_today")}
                  />
                  <Button
                    variant="outlined"
                    onClick={save}
                    disabled={!canSubmitSave}>
                    {t("intervals.saved.save")}
                  </Button>
                </div>
                {limitReached && (
                  <Text size="small" greyed>
                    {t("intervals.saved.limit_reached", {
                      count: MAX_SAVED_INTERVALS,
                    })}
                  </Text>
                )}
              </div>
            </>
          )}
          {(canSave || savedIntervals.length > 0) && (
            <>
              <Divider flexItem className={s.divider} />
              <SavedIntervals
                savedIntervals={savedIntervals}
                selectedId={currentSaved?.id}
                onSelect={applySaved}
                onDelete={canSave ? deleteSaved : undefined}
              />
            </>
          )}
        </div>
      </Dialog>
    </>
  );
}
