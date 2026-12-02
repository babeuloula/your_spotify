import { CircularProgress } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Route, Routes } from "react-router-dom";
import ButtonsHeader from "../../components/ButtonsHeader";
import FullscreenCentered from "../../components/FullscreenCentered";
import Header from "../../components/Header";
import Masonry from "../../components/Masonry";
import Text from "../../components/Text";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectSettings } from "../../services/redux/modules/settings/selector";
import {
  selectIsPublic,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { compact, conditionalEntry } from "../../services/tools";
import AccountInfos from "./AccountInfos";
import AllowRegistration from "./AllowRegistration";
import BlacklistArtist from "./BlacklistArtist";
import BlacklistPlaylist from "./BlacklistPlaylist";
import DarkMode from "./DarkMode";
import DeleteUser from "./DeleteUser";
import ExportLastfm from "./ExportLastfm";
import Importer from "./Importer";
import s from "./index.module.css";
import PublicToken from "./PublicToken";
import RelogToSpotify from "./RelogToSpotify";
import ServerLogs from "./ServerLogs";
import SetAdmin from "./SetAdmin";
import SpotifyAccountInfos from "./SpotifyAccountInfos";
import Timezone from "./Timezone";
import DateFormat from "./DateFormat";
import Language from "./Language";
import { StatMeasurement } from "./StatMeasurement";
import EnableAffinity from "./EnableAffinity";
import ExportHistory from "./ExportHistory";
import ProfilePublic from "./ProfilePublic";
import CountFeaturedArtists from "./CountFeaturedArtists";
import LikedSongsPlaylist from "./LikedSongsPlaylist";

export default function Settings() {
  const { t } = useTranslation();
  const settings = useSelector(selectSettings);
  const sme = useAPI(api.sme);
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);

  if (!settings) {
    return (
      <FullscreenCentered>
        <CircularProgress />
        <Text element="h3" size="big">
          {t("settings.page.loading")}
        </Text>
      </FullscreenCentered>
    );
  }

  if (!user) {
    return null;
  }

  const tabs = compact([
    { url: "/settings/account", label: t("settings.page.tabs.account") },
    conditionalEntry(
      {
        url: "/settings/statistics",
        label: t("settings.page.tabs.statistics"),
      },
      !isPublic,
    ),
    conditionalEntry(
      { url: "/settings/admin", label: t("settings.page.tabs.admin") },
      user.admin && !isPublic,
    ),
    conditionalEntry(
      { url: "/settings/logs", label: t("settings.page.tabs.logs") },
      user.admin && !isPublic,
    ),
  ]);

  return (
    <div>
      <Header
        title={t("settings.page.title")}
        subtitle={t("settings.page.subtitle")}
        hideInterval
      />
      <ButtonsHeader items={tabs} />
      <div className={s.content}>
        <Routes>
          <Route
            path="/account"
            element={
              <Masonry>
                {!isPublic && (
                  <AccountInfos
                    user={user}
                    settings={settings}
                    isPublic={isPublic}
                  />
                )}
                {sme && !isPublic && (
                  <SpotifyAccountInfos spotifyAccount={sme} />
                )}
                <DarkMode />
                {!isPublic && <Language />}
                {!isPublic && <RelogToSpotify />}
                {!isPublic && <Importer />}
                {!isPublic && <ExportHistory />}
                {!isPublic && <PublicToken />}
                {!isPublic && <ExportLastfm />}
                {!isPublic && <ProfilePublic />}
                {!isPublic && <LikedSongsPlaylist />}
              </Masonry>
            }
          />
          <Route
            path="/admin"
            element={
              <Masonry>
                {user.admin && !isPublic && <SetAdmin />}
                {user.admin && !isPublic && <DeleteUser />}
                {user.admin && !isPublic && (
                  <AllowRegistration settings={settings} />
                )}
                {user.admin && !isPublic && (
                  <EnableAffinity settings={settings} />
                )}
              </Masonry>
            }
          />
          <Route
            path="/logs"
            element={user.admin && !isPublic ? <ServerLogs /> : null}
          />
          <Route
            path="/statistics"
            element={
              <Masonry>
                {!isPublic && <BlacklistArtist />}
                {!isPublic && <BlacklistPlaylist />}
                {!isPublic && <Timezone />}
                {!isPublic && <DateFormat />}
                {!isPublic && <StatMeasurement />}
                {!isPublic && <CountFeaturedArtists />}
              </Masonry>
            }
          />
        </Routes>
      </div>
    </div>
  );
}
