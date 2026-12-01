import { Input, Button } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import TitleCard from "../../../components/TitleCard";
import { changeUsername } from "../../../services/redux/modules/user/thunk";
import { User } from "../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../services/redux/tools";
import { GlobalPreferences } from "../../../services/types";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

interface AccountInfosProps {
  user: User;
  settings: GlobalPreferences;
  isPublic: boolean;
}

export default function AccountInfos({
  user,
  settings,
  isPublic,
}: AccountInfosProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [name, setName] = useState("");

  const submit = (ev: React.SyntheticEvent) => {
    ev.preventDefault();
    dispatch(changeUsername(name));
  };

  return (
    <TitleCard title={t("settings.account_infos.title")}>
      <SettingLine
        left={t("settings.account_infos.account_id")}
        right={user._id}
      />
      <SettingLine
        left={t("settings.account_infos.account_name")}
        right={user.username}
      />
      <SettingLine
        left={t("settings.account_infos.allow_registrations")}
        right={
          settings.allowRegistrations
            ? t("settings.common.yes")
            : t("settings.common.no")
        }
      />
      {!isPublic && (
        <form onSubmit={submit} className={s.root}>
          <Input
            placeholder={t("settings.account_infos.rename_placeholder")}
            fullWidth
            value={name}
            onChange={(ev) => setName(ev.target.value)}
          />
          <Button type="submit" variant="contained">
            {t("settings.account_infos.change")}
          </Button>
        </form>
      )}
    </TitleCard>
  );
}
