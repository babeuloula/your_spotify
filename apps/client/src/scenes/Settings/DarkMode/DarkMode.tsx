import { useTranslation } from "react-i18next";
import TitleCard from "../../../components/TitleCard";
import SettingLine from "../SettingLine";
import DarkModeSwitch from "./DarkModeSwitch";

export default function DarkMode() {
  const { t } = useTranslation();
  return (
    <TitleCard title={t("settings.dark_mode.title")}>
      <SettingLine
        left={t("settings.dark_mode.label")}
        right={<DarkModeSwitch />}
      />
    </TitleCard>
  );
}
