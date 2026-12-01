import { useTranslation } from "react-i18next";
import TitleCard from "../../../components/TitleCard";
import { SpotifyMe } from "../../../services/types";
import SettingLine from "../SettingLine";

interface SpotifyAccountInfosProps {
  spotifyAccount: SpotifyMe;
}

export default function SpotifyAccountInfos({
  spotifyAccount,
}: SpotifyAccountInfosProps) {
  const { t } = useTranslation();
  return (
    <TitleCard title={t("settings.spotify_account.title")}>
      <SettingLine
        left={t("settings.spotify_account.id")}
        right={spotifyAccount.id}
      />
      <SettingLine
        left={t("settings.spotify_account.mail")}
        right={spotifyAccount.email}
      />
      <SettingLine
        left={t("settings.spotify_account.product_type")}
        right={spotifyAccount.product}
      />
    </TitleCard>
  );
}
