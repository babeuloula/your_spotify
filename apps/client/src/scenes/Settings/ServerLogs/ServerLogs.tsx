import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import {
  api,
  ServerLogLevel,
  ServerLogLine,
} from "../../../services/apis/api";
import { getLocale } from "../../../services/date";
import s from "./index.module.css";

const levels: ServerLogLevel[] = ["debug", "info", "warn", "error"];

const levelToKey = {
  debug: "settings.server_logs.levels.debug",
  info: "settings.server_logs.levels.info",
  warn: "settings.server_logs.levels.warn",
  error: "settings.server_logs.levels.error",
} as const satisfies Record<ServerLogLevel, string>;

function formatDate(date: string) {
  return new Intl.DateTimeFormat(getLocale(), {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(date));
}

export default function ServerLogs() {
  const { t } = useTranslation();
  const [lines, setLines] = useState<ServerLogLine[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [minLevel, setMinLevel] = useState<ServerLogLevel>("info");

  // eslint-disable-next-line react-no-manual-memo/no-hook-memo
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.getLogs();
      setLines(data);
      setError(false);
    } catch (e) {
      console.error(e);
      setError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh().catch(console.error);
  }, [refresh]);

  // Newest lines first
  // eslint-disable-next-line react-no-manual-memo/no-hook-memo
  const filtered = useMemo(() => {
    const min = levels.indexOf(minLevel);
    return (lines ?? [])
      .filter((line) => levels.indexOf(line.level) >= min)
      .reverse();
  }, [lines, minLevel]);

  return (
    <TitleCard title={t("settings.server_logs.title")}>
      <Text element="div" size="normal">
        {t("settings.server_logs.description")}
      </Text>
      <div className={s.toolbar}>
        <FormControl className={s.select} size="small">
          <InputLabel id="server-logs-level">
            {t("settings.server_logs.level_label")}
          </InputLabel>
          <Select
            labelId="server-logs-level"
            value={minLevel}
            label={t("settings.server_logs.level_label")}
            onChange={(ev) => setMinLevel(ev.target.value as ServerLogLevel)}>
            {levels.map((level) => (
              <MenuItem key={level} value={level}>
                {t(levelToKey[level])}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button onClick={() => refresh()} disabled={loading}>
          {t("settings.server_logs.refresh")}
        </Button>
        {loading && <CircularProgress size={16} />}
        {lines && (
          <Text size="normal">
            {t("settings.server_logs.count", { count: filtered.length })}
          </Text>
        )}
      </div>
      {error && (
        <Text element="div" size="normal">
          {t("settings.server_logs.error")}
        </Text>
      )}
      {lines && filtered.length === 0 && (
        <Text element="div" size="normal">
          {t("settings.server_logs.empty")}
        </Text>
      )}
      {filtered.length > 0 && (
        <div className={s.logs}>
          {filtered.map((line) => (
            <pre key={line.id} className={clsx(s.line, s[line.level])}>
              <span className={s.date}>{formatDate(line.date)}</span> [
              {line.level}] {line.message}
            </pre>
          ))}
        </div>
      )}
    </TitleCard>
  );
}
