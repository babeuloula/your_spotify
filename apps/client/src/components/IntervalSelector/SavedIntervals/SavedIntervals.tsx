import { Delete } from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { DateFormatter, intervalToDisplay } from "../../../services/date";
import i18n from "../../../services/i18n";
import { SavedInterval } from "../../../services/redux/modules/user/types";
import Text from "../../Text";
import s from "./index.module.css";

/** Dates of a saved range, in the current language */
export function savedIntervalToText(saved: SavedInterval) {
  const start = new Date(saved.start);
  if (saved.end === null) {
    return i18n.t("intervals.saved.since", {
      start: DateFormatter.toDayMonthYear(start),
    });
  }
  return intervalToDisplay(start, new Date(saved.end));
}

interface SavedIntervalsProps {
  savedIntervals: SavedInterval[];
  selectedId: string | undefined;
  onSelect: (saved: SavedInterval) => void;
  onDelete?: (saved: SavedInterval) => void;
}

export default function SavedIntervals({
  savedIntervals,
  selectedId,
  onSelect,
  onDelete,
}: SavedIntervalsProps) {
  const { t } = useTranslation();

  return (
    <div className={s.root}>
      <Text size="normal" weight="bold">
        {t("intervals.saved.title")}
      </Text>
      {savedIntervals.length === 0 && (
        <Text size="small" greyed>
          {t("intervals.saved.none")}
        </Text>
      )}
      {savedIntervals.map((saved) => (
        <div
          key={saved.id}
          className={clsx(s.item, saved.id === selectedId && s.selected)}>
          <button
            type="button"
            className={clsx("no-button", s.select)}
            onClick={() => onSelect(saved)}>
            <Text size="normal">{saved.name}</Text>
            <Text size="small" greyed>
              {savedIntervalToText(saved)}
            </Text>
          </button>
          {onDelete && (
            <Tooltip title={t("intervals.saved.delete", { name: saved.name })}>
              <IconButton
                size="small"
                aria-label={t("intervals.saved.delete", { name: saved.name })}
                onClick={() => onDelete(saved)}>
                <Delete fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
}
