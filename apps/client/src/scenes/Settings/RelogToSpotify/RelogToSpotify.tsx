import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import TitleCard from "../../../components/TitleCard";
import { getSpotifyLogUrl } from "../../../services/tools";
import SettingLine from "../SettingLine";

export default function RelogToSpotify() {
  const { t } = useTranslation();
  return (
    <TitleCard title={t("settings.relog.title")}>
      <SettingLine
        left={t("settings.relog.label")}
        right={
          <Button>
            <a href={getSpotifyLogUrl()}>{t("settings.relog.button")}</a>
          </Button>
        }
      />
    </TitleCard>
  );
}
