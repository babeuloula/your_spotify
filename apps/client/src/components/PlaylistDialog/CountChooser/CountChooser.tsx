import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Input,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import s from "./index.module.css";

interface CountChooserProps {
  value: number;
  setValue: (newNumber: number) => void;
}

const DEFAULT_CHOICES = [10, 25, 50, 100];

export default function CountChooser({ value, setValue }: CountChooserProps) {
  const { t } = useTranslation();
  const [inputType, setInputType] = useState<"default" | "custom">("default");

  const internSetValue = (newValue: string | number, fromSelect = false) => {
    if (newValue === "custom") {
      setInputType("custom");
    } else {
      if (fromSelect) {
        setInputType("default");
      }
      if (typeof newValue === "string") {
        setValue(+newValue.slice(0, 10));
      } else if (typeof newValue === "number") {
        setValue(newValue);
      }
    }
  };

  return (
    <>
      <FormControl fullWidth className={s.numberSelect}>
        <InputLabel id="number">{t("playlist.count.label")}</InputLabel>
        <Select
          labelId="number"
          label={t("playlist.count.label")}
          displayEmpty
          value={inputType === "default" ? value.toString() : "custom"}
          onChange={(ev) => internSetValue(ev.target.value, true)}>
          {DEFAULT_CHOICES.map((choice) => (
            <MenuItem key={choice} value={choice}>
              {choice}
            </MenuItem>
          ))}
          <MenuItem value="custom">{t("playlist.count.custom")}</MenuItem>
        </Select>
      </FormControl>
      {inputType === "custom" && (
        <Input
          className={s.input}
          datatype="number"
          placeholder={t("playlist.count.custom_placeholder")}
          fullWidth
          value={value.toString()}
          onChange={(ev) => internSetValue(ev.target.value)}
        />
      )}
    </>
  );
}
