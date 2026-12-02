import { useCallback, useEffect, useState } from "react";
import {
  CircularProgress,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { getImports } from "../../../services/redux/modules/import/thunk";
import { selectImportStates } from "../../../services/redux/modules/import/selector";
import { ImporterStateType } from "../../../services/redux/modules/import/types";
import Text from "../../../components/Text";
import { useAppDispatch } from "../../../services/redux/tools";
import TitleCard from "../../../components/TitleCard";
import ImportHistory from "./ImportHistory";
import s from "./index.module.css";
import Privacy from "./Privacy";
import FullPrivacy from "./FullPrivacy";

const ImportTypeToComponent = {
  privacy: { labelKey: "settings.importer.types.privacy", component: Privacy },
  "full-privacy": {
    labelKey: "settings.importer.types.full_privacy",
    component: FullPrivacy,
  },
} as const satisfies Record<ImporterStateType, unknown>;

const REFRESH_IF_RUNNING_INTERVAL = 2000;

const DEFAULT_MIN_PLAYED_SECONDS = 30;
const MAX_MIN_PLAYED_SECONDS = 600;

function parseMinPlayedSeconds(value: string) {
  if (!/^\d+$/.test(value.trim())) {
    return null;
  }
  const seconds = Number(value);
  return seconds <= MAX_MIN_PLAYED_SECONDS ? seconds : null;
}

export default function Importer() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const imports = useSelector(selectImportStates);
  const [importType, setImportType] = useState<ImporterStateType>(
    ImporterStateType.privacy,
  );
  const [minPlayed, setMinPlayed] = useState(
    String(DEFAULT_MIN_PLAYED_SECONDS),
  );
  const minPlayedSeconds = parseMinPlayedSeconds(minPlayed);

  // eslint-disable-next-line react-no-manual-memo/no-hook-memo
  const fetch = useCallback(
    (force = false) => dispatch(getImports(force)).catch(console.error),
    [dispatch],
  );

  // Always reload the list when the card is displayed: the stored one may be
  // stale (import started or finished while on another page)
  useEffect(() => {
    fetch(true).catch(console.error);
  }, [fetch]);

  const running = imports?.find((st) => st.status === "progress");
  const Component = importType
    ? ImportTypeToComponent[importType].component
    : null;

  const isAtLeastOneImportRunning = Boolean(running);

  // Poll the imports while one is running so that the progress updates live,
  // and stop as soon as it is over (or the card is unmounted)
  useEffect(() => {
    if (!isAtLeastOneImportRunning) {
      return;
    }
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      await fetch(true).catch(console.error);
      if (!cancelled) {
        timeout = setTimeout(refresh, REFRESH_IF_RUNNING_INTERVAL);
      }
    }

    timeout = setTimeout(refresh, REFRESH_IF_RUNNING_INTERVAL);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [fetch, isAtLeastOneImportRunning]);

  if (!imports) {
    return <CircularProgress />;
  }

  return (
    <TitleCard title={t("settings.importer.title")}>
      <div>
        {running && (
          <div>
            <Text className={s.progress} size="normal">
              {t("settings.importer.progress", {
                current: running.current,
                total: running.total,
              })}
            </Text>
            <LinearProgress
              style={{ width: "100%" }}
              variant="determinate"
              value={(running.current / running.total) * 100}
            />
          </div>
        )}
      </div>
      {!running && (
        <div>
          <FormControl className={s.selectimport}>
            <InputLabel id="import-type-select">
              {t("settings.importer.type_label")}
            </InputLabel>
            <Select
              labelId="import-type-select"
              value={importType}
              label={t("settings.importer.type_label")}
              onChange={(ev) =>
                setImportType(ev.target.value as ImporterStateType)
              }>
              {Object.values(ImporterStateType).map((typ) => (
                <MenuItem value={typ} key={typ}>
                  {t(ImportTypeToComponent[typ].labelKey)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            className={s.minplayed}
            type="number"
            size="small"
            label={t("settings.importer.min_played.label")}
            value={minPlayed}
            onChange={(ev) => setMinPlayed(ev.target.value)}
            error={minPlayedSeconds === null}
            helperText={
              minPlayedSeconds === null
                ? t("settings.importer.min_played.invalid")
                : t("settings.importer.min_played.help")
            }
            slotProps={{
              htmlInput: { min: 0, max: MAX_MIN_PLAYED_SECONDS, step: 1 },
            }}
          />
          {Component && <Component minPlayedSeconds={minPlayedSeconds} />}
        </div>
      )}
      {imports.length > 0 && <ImportHistory />}
    </TitleCard>
  );
}
