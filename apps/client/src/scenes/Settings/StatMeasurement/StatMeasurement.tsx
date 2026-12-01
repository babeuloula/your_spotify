import { MenuItem, Select } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { changeStatUnit } from "../../../services/redux/modules/settings/thunk";
import { selectStatMeasurement } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

const units = [
  { nameKey: "settings.stat_measurement.units.number", value: "number" },
  { nameKey: "settings.stat_measurement.units.duration", value: "duration" },
] as const;

export function StatMeasurement() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const statMeasurement = useSelector(selectStatMeasurement);

  const handleChangeStatMeasurement = (
    newStatUnit: string | null | undefined,
  ) => {
    if (newStatUnit !== "number" && newStatUnit !== "duration") {
      return;
    }
    dispatch(changeStatUnit(newStatUnit ?? "number")).catch(console.error);
  };

  return (
    <TitleCard title={t("settings.stat_measurement.title")}>
      <Text element="span" className={s.marginbottom} size="normal">
        {t("settings.stat_measurement.description")}
      </Text>
      <SettingLine
        left={t("settings.stat_measurement.label")}
        right={
          <Select
            variant="standard"
            value={statMeasurement}
            onChange={(ev) => handleChangeStatMeasurement(ev.target.value)}>
            {units.map((unit) => (
              <MenuItem key={unit.value} value={unit.value}>
                {t(unit.nameKey)}
              </MenuItem>
            ))}
          </Select>
        }
      />
    </TitleCard>
  );
}
