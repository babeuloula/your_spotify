import { Select, MenuItem } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { changeDateFormat } from "../../../services/redux/modules/settings/thunk";
import { selectDateFormat } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import { dateFormats } from "./dateFormats";
import s from "./index.module.css";

export default function DateFormat() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const currentDateFormat = useSelector(selectDateFormat);

  const handleChangeDateFormat = (newDateFormat: string | null | undefined) => {
    dispatch(changeDateFormat(newDateFormat ?? "default")).catch(console.error);
  };

  return (
    <TitleCard title={t("settings.date_format.title")}>
      <Text element="span" className={s.marginbottom} size="normal">
        {t("settings.date_format.description")}
      </Text>
      <SettingLine
        left={t("settings.date_format.label")}
        right={
          <Select
            variant="standard"
            value={currentDateFormat}
            onChange={(ev) => handleChangeDateFormat(ev.target.value)}>
            <MenuItem value="default">
              {t("settings.date_format.follow_language")}
            </MenuItem>
            {dateFormats.map((dateFormat) => (
              <MenuItem key={dateFormat.code} value={dateFormat.code}>
                {dateFormat.name}
              </MenuItem>
            ))}
          </Select>
        }
      />
    </TitleCard>
  );
}
