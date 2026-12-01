import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { changeRegistrations } from "../../../services/redux/modules/settings/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import { GlobalPreferences } from "../../../services/types";
import SettingLine from "../SettingLine";

interface AllowRegistrationProps {
  settings: GlobalPreferences;
}

export default function AllowRegistration({
  settings,
}: AllowRegistrationProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const allowRegistration = () => {
    if (!settings) {
      return;
    }
    dispatch(changeRegistrations(!settings.allowRegistrations));
  };

  return (
    <TitleCard title={t("settings.allow_registration.title")}>
      <SettingLine
        left={
          <Text size="normal">
            {t("settings.allow_registration.label")}
          </Text>
        }
        right={
          <Button onClick={allowRegistration}>
            {settings.allowRegistrations
              ? t("settings.common.yes")
              : t("settings.common.no")}
          </Button>
        }
      />
    </TitleCard>
  );
}
