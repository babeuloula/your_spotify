import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

export default function ExportHistory() {
  const { t } = useTranslation();

  return (
    <TitleCard title={t("settings.export_history.title")}>
      <Text element="div" className={s.description} size="normal">
        {t("settings.export_history.description")}
      </Text>
      <SettingLine
        left={t("settings.export_history.label")}
        right={
          // The server streams the file as an attachment, the browser
          // downloads it directly without keeping it in memory
          <Button component="a" href={api.historyExportUrl()}>
            {t("settings.export_history.button")}
          </Button>
        }
      />
    </TitleCard>
  );
}
