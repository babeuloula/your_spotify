import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { enableAffinity } from "../../../services/redux/modules/settings/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import { GlobalPreferences } from "../../../services/types";
import SettingLine from "../SettingLine";

interface EnableAffinityProps {
  settings: GlobalPreferences;
}

export default function EnableAffinity({ settings }: EnableAffinityProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  console.log("affiinity", settings);

  const handleEnable = () => {
    if (!settings) {
      return;
    }
    dispatch(enableAffinity(!settings.allowAffinity)).catch(console.error);
  };

  return (
    <TitleCard title={t("settings.affinity.title")}>
      <SettingLine
        left={<Text size="normal">{t("settings.affinity.label")}</Text>}
        right={
          <Button onClick={handleEnable}>
            {settings.allowAffinity
              ? t("settings.common.yes")
              : t("settings.common.no")}
          </Button>
        }
      />
    </TitleCard>
  );
}
