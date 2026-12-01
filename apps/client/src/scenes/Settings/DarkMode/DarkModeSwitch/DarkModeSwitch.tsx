import { MenuItem, Select } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { selectDarkMode } from "../../../../services/redux/modules/user/selector";
import { setDarkMode } from "../../../../services/redux/modules/user/thunk";
import { DarkModeType } from "../../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../../services/redux/tools";

export default function DarkModeSwitch() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const dark = useSelector(selectDarkMode);

  const changeDarkMode = (mode: DarkModeType) => {
    dispatch(setDarkMode(mode));
  };

  return (
    <Select
      variant="standard"
      value={dark}
      onChange={(ev) => changeDarkMode(ev.target.value as DarkModeType)}>
      <MenuItem value="follow">{t("settings.dark_mode.follow")}</MenuItem>
      <MenuItem value="dark">{t("settings.dark_mode.dark")}</MenuItem>
      <MenuItem value="light">{t("settings.dark_mode.light")}</MenuItem>
    </Select>
  );
}
