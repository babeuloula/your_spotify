import { useState } from "react";
import { Switch } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { changeCountFeaturedArtists } from "../../../services/redux/modules/settings/thunk";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

export default function CountFeaturedArtists() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(false);
  const checked = Boolean(user?.settings.countFeaturedArtists);

  const onChange = async (value: boolean) => {
    setLoading(true);
    await dispatch(changeCountFeaturedArtists(value)).catch(console.error);
    setLoading(false);
  };

  return (
    <TitleCard title={t("settings.count_featured_artists.title")}>
      <Text element="span" className={s.marginbottom} size="normal">
        {t("settings.count_featured_artists.description")}
      </Text>
      <SettingLine
        left={t("settings.count_featured_artists.label")}
        right={
          <Switch
            checked={checked}
            disabled={loading}
            onChange={(_, value) => {
              onChange(value).catch(console.error);
            }}
          />
        }
      />
    </TitleCard>
  );
}
