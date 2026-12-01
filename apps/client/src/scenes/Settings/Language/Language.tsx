import { MenuItem, Select } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";

import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { SUPPORTED_LANGUAGES } from "../../../services/i18n";
import { changeLanguage } from "../../../services/redux/modules/settings/thunk";
import { selectLanguage } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

export default function Language() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const currentLanguage = useSelector(selectLanguage);

  const handleChangeLanguage = (newLanguage: string) => {
    dispatch(changeLanguage(newLanguage)).catch(console.error);
  };

  return (
    <TitleCard title={t("settings.language.title")}>
      <Text element="span" className={s.marginbottom} size="normal">
        {t("settings.language.description")}
      </Text>
      <SettingLine
        left={t("settings.language.label")}
        right={
          <Select
            variant="standard"
            value={currentLanguage}
            onChange={(ev) => handleChangeLanguage(ev.target.value)}>
            <MenuItem value="default">
              {t("settings.language.follow_browser")}
            </MenuItem>
            {SUPPORTED_LANGUAGES.map((language) => (
              <MenuItem key={language.code} value={language.code}>
                {language.name}
              </MenuItem>
            ))}
          </Select>
        }
      />
    </TitleCard>
  );
}
