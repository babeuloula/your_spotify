import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";

import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

// Last.fm refuses scrobbles older than 14 days
const LASTFM_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export default function ExportLastfm() {
  const { t } = useTranslation();

  // The server streams the file as an attachment, the browser downloads it
  // directly. The start date is computed on click so that it is never stale.
  const downloadRecent = () => {
    window.location.href = api.lastfmExportUrl(
      new Date(Date.now() - LASTFM_MAX_AGE_MS),
    );
  };

  return (
    <TitleCard title={t("settings.export_lastfm.title")}>
      <Text element="div" className={s.description} size="normal">
        {t("settings.export_lastfm.description")}
      </Text>
      <SettingLine
        left={t("settings.export_lastfm.recent")}
        right={
          <Button onClick={downloadRecent}>
            {t("settings.export_lastfm.button")}
          </Button>
        }
      />
      <SettingLine
        left={t("settings.export_lastfm.all")}
        right={
          <Button component="a" href={api.lastfmExportUrl()}>
            {t("settings.export_lastfm.button")}
          </Button>
        }
      />
    </TitleCard>
  );
}
