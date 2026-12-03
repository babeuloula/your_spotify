import { useCallback, useEffect, useState } from "react";
import { CircularProgress, LinearProgress, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { getImports } from "../../../services/redux/modules/import/thunk";
import { selectImportStates } from "../../../services/redux/modules/import/selector";
import Text from "../../../components/Text";
import { useAppDispatch } from "../../../services/redux/tools";
import { DateFormatter } from "../../../services/date";
import TitleCard from "../../../components/TitleCard";
import ImportHistory from "./ImportHistory";
import s from "./index.module.css";
import Upload from "./Upload";

const REFRESH_IF_RUNNING_INTERVAL = 2000;
// Nothing moves while Spotify rate limits the import, no need to poll as often
const REFRESH_IF_PAUSED_INTERVAL = 30000;
// Leaves the server the time to start the scheduled retry
const REFRESH_AFTER_RETRY_DELAY = 3000;
// Longest delay setTimeout accepts
const MAX_TIMEOUT = 2 ** 31 - 1;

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
  const isAtLeastOneImportRunning = Boolean(running);
  const pausedUntil = running?.pausedUntil ?? null;
  const isPaused = Boolean(pausedUntil);

  // Poll the imports while one is running so that the progress updates live,
  // and stop as soon as it is over (or the card is unmounted)
  useEffect(() => {
    if (!isAtLeastOneImportRunning) {
      return;
    }
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const interval = isPaused
      ? REFRESH_IF_PAUSED_INTERVAL
      : REFRESH_IF_RUNNING_INTERVAL;

    async function refresh() {
      await fetch(true).catch(console.error);
      if (!cancelled) {
        timeout = setTimeout(refresh, interval);
      }
    }

    timeout = setTimeout(refresh, interval);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [fetch, isAtLeastOneImportRunning, isPaused]);

  // Reload the list when the next automatic retry is due, so that the
  // progress polling above takes over once it has started
  const nextRetryAt = imports
    ?.map((st) => (st.status === "failure" ? st.nextRetryAt : null))
    .filter((date): date is string => Boolean(date))
    .sort()[0];

  useEffect(() => {
    if (!nextRetryAt || isAtLeastOneImportRunning) {
      return;
    }
    const delay = Math.min(
      Math.max(new Date(nextRetryAt).getTime() - Date.now(), 0) +
        REFRESH_AFTER_RETRY_DELAY,
      MAX_TIMEOUT,
    );
    const timeout = setTimeout(() => {
      fetch(true).catch(console.error);
    }, delay);
    return () => clearTimeout(timeout);
  }, [fetch, nextRetryAt, isAtLeastOneImportRunning]);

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
            {pausedUntil && (
              <Text className={s.paused} size="normal">
                {t("settings.importer.paused", {
                  date: DateFormatter.toMinuteHourDayMonthYear(
                    new Date(pausedUntil),
                  ),
                })}
              </Text>
            )}
          </div>
        )}
      </div>
      {!running && (
        <div>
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
          <Upload minPlayedSeconds={minPlayedSeconds} />
        </div>
      )}
      {imports.length > 0 && <ImportHistory />}
    </TitleCard>
  );
}
