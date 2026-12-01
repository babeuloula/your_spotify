import { Switch } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { setProfilePublic } from "../../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";

export default function ProfilePublic() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const profilePublic = Boolean(user?.settings.profilePublic);

  return (
    <TitleCard title={t("community.settings.title")}>
      <Text element="div" size="normal">
        {t("community.settings.help")}
      </Text>
      <SettingLine
        left={t("community.settings.label")}
        right={
          <Switch
            checked={profilePublic}
            onChange={(_, checked) => {
              dispatch(setProfilePublic(checked)).catch(console.error);
            }}
          />
        }
      />
    </TitleCard>
  );
}
