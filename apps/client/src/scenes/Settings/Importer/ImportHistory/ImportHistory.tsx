import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { CircularProgress } from "@mui/material";
import SettingLine from "../../SettingLine";
import { selectImportStates } from "../../../../services/redux/modules/import/selector";
import {
  cancelImportAutoRetry,
  cleanupImport,
  startImport,
} from "../../../../services/redux/modules/import/thunk";
import ThreePoints from "../../../../components/ThreePoints";
import { compact } from "../../../../services/tools";
import {
  ImportErrorCode,
  ImporterState,
  ImporterStateStatus,
  ImporterStateType,
} from "../../../../services/redux/modules/import/types";
import Text from "../../../../components/Text";
import { useAppDispatch } from "../../../../services/redux/tools";
import { DateFormatter } from "../../../../services/date";
import s from "./index.module.css";

const statusToKey = {
  "failure-removed": "settings.importer.history.status.failure_removed",
  failure: "settings.importer.history.status.failure",
  progress: "settings.importer.history.status.progress",
  success: "settings.importer.history.status.success",
} as const satisfies Record<ImporterStateStatus, string>;

function statusKey(state: ImporterState) {
  if (state.status === "progress" && state.pausedUntil) {
    return "settings.importer.history.status.paused";
  }
  return statusToKey[state.status];
}

const typeToKey = {
  [ImporterStateType.privacy]: "settings.importer.types.privacy",
  [ImporterStateType.fullPrivacy]: "settings.importer.types.full_privacy",
} as const satisfies Record<ImporterStateType, string>;

const errorToKey = {
  rate_limited: "settings.importer.history.errors.rate_limited",
  spotify_unavailable: "settings.importer.history.errors.spotify_unavailable",
  timeout: "settings.importer.history.errors.timeout",
  network: "settings.importer.history.errors.network",
  database: "settings.importer.history.errors.database",
  interrupted: "settings.importer.history.errors.interrupted",
  files_unavailable: "settings.importer.history.errors.files_unavailable",
  spotify_auth: "settings.importer.history.errors.spotify_auth",
  spotify_error: "settings.importer.history.errors.spotify_error",
  unknown: "settings.importer.history.errors.unknown",
} as const satisfies Record<ImportErrorCode, string>;

function RetryInfo({ state }: { state: ImporterState }) {
  const { t } = useTranslation();
  const max = state.maxAutoRetries ?? 0;
  const lines: string[] = [];
  if (state.status === "failure" && state.lastError) {
    lines.push(
      t("settings.importer.history.last_error", {
        error: t(errorToKey[state.lastError] ?? errorToKey.unknown),
      }),
    );
  }
  if (state.status === "failure" && state.nextRetryAt) {
    lines.push(
      t("settings.importer.history.next_retry", {
        date: DateFormatter.listenedAt(new Date(state.nextRetryAt)),
        attempt: (state.autoRetries ?? 0) + 1,
        max,
      }),
    );
  }
  if (state.status === "progress" && state.pausedUntil) {
    lines.push(
      t("settings.importer.history.paused_until", {
        date: DateFormatter.toMinuteHourDayMonthYear(
          new Date(state.pausedUntil),
        ),
      }),
    );
  }
  if (state.status === "progress" && state.autoRetries) {
    lines.push(
      t("settings.importer.history.auto_retry_running", {
        attempt: state.autoRetries,
        max,
      }),
    );
  }
  if (lines.length === 0) {
    return null;
  }
  return (
    <Text className={s.retryinfo} size="small" greyed>
      {lines.join(" · ")}
    </Text>
  );
}

export default function ImportHistory() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const imports = useSelector(selectImportStates);

  const cleanImport = async (id: string) => {
    dispatch(cleanupImport(id)).catch(console.error);
  };

  const onImport = async (id: string) => {
    await dispatch(startImport({ id }));
  };

  const cancelAutoRetry = async (id: string) => {
    await dispatch(cancelImportAutoRetry(id));
  };

  const actions = (st: ImporterState) =>
    compact([
      st.status === "failure"
        ? {
            label: t(
              st.nextRetryAt
                ? "settings.importer.history.retry_now"
                : "settings.importer.history.retry",
            ),
            onClick: () => onImport(st._id),
          }
        : undefined,
      st.status === "failure" && st.nextRetryAt
        ? {
            label: t("settings.importer.history.cancel_auto_retry"),
            onClick: () => cancelAutoRetry(st._id),
          }
        : undefined,
      st.status === "failure"
        ? {
            label: t("settings.importer.history.clean_up"),
            onClick: () => cleanImport(st._id),
            style: "destructive" as const,
          }
        : undefined,
    ]);

  if (!imports) {
    return <CircularProgress />;
  }

  return (
    <div className={s.importhistory}>
      <Text element="h3" size="big">
        {t("settings.importer.history.title")}
      </Text>
      {imports.map((st) => (
        <SettingLine
          key={st._id}
          left={
            <Text size="normal">
              {t("settings.importer.history.import_of", {
                date: DateFormatter.listenedAt(new Date(st.createdAt)),
              })}
              <Text className={s.importertype} size="normal">
                {t("settings.importer.history.from", {
                  type: t(typeToKey[st.type]),
                })}
              </Text>
              <RetryInfo state={st} />
            </Text>
          }
          right={
            <div className={s.right}>
              <Text size="normal">
                {t("settings.importer.history.progress", {
                  status: t(statusKey(st)),
                  current: st.current,
                  total: st.total,
                })}
              </Text>
              {/* Only failed imports have actions: no empty menu otherwise,
                  the empty slot keeps the progress aligned between rows */}
              {actions(st).length > 0 ? (
                <ThreePoints items={actions(st)} />
              ) : (
                <div className={s.noactions} aria-hidden />
              )}
            </div>
          }
        />
      ))}
    </div>
  );
}
