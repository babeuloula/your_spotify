import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { CircularProgress } from "@mui/material";
import SettingLine from "../../SettingLine";
import { selectImportStates } from "../../../../services/redux/modules/import/selector";
import {
  cleanupImport,
  startImportPrivacy,
} from "../../../../services/redux/modules/import/thunk";
import ThreePoints from "../../../../components/ThreePoints";
import { compact } from "../../../../services/tools";
import {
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

const typeToKey = {
  [ImporterStateType.privacy]: "settings.importer.types.privacy",
  [ImporterStateType.fullPrivacy]: "settings.importer.types.full_privacy",
} as const satisfies Record<ImporterStateType, string>;

export default function ImportHistory() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const imports = useSelector(selectImportStates);

  const cleanImport = async (id: string) => {
    dispatch(cleanupImport(id)).catch(console.error);
  };

  const onImport = async (id: string) => {
    await dispatch(startImportPrivacy({ id }));
  };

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
            </Text>
          }
          right={
            <div className={s.right}>
              <Text size="normal">
                {t("settings.importer.history.progress", {
                  status: t(statusToKey[st.status]),
                  current: st.current,
                  total: st.total,
                })}
              </Text>
              <ThreePoints
                items={compact([
                  st.status === "failure"
                    ? {
                        label: t("settings.importer.history.retry"),
                        onClick: () => onImport(st._id),
                      }
                    : undefined,
                  st.status === "failure"
                    ? {
                        label: t("settings.importer.history.clean_up"),
                        onClick: () => cleanImport(st._id),
                        style: "destructive",
                      }
                    : undefined,
                ])}
              />
            </div>
          }
        />
      ))}
    </div>
  );
}
