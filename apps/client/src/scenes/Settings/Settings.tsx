import { ReactNode, useState } from "react";
import { CaretRight } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { DetailLoading } from "../../components/design/DetailLoading";
import Header from "../../components/Header";
import { BareCardContext } from "../../components/TitleCard/TitleCard";
import Sheet from "../../components/ui/Sheet";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { SUPPORTED_LANGUAGES } from "../../services/i18n";
import { selectAccounts } from "../../services/redux/modules/admin/selector";
import { selectSettings } from "../../services/redux/modules/settings/selector";
import {
  selectBlacklistedArtists,
  selectBlacklistedPlaylists,
  selectDarkMode,
  selectDateFormat,
  selectIsPublic,
  selectLanguage,
  selectTimezone,
  selectUser,
} from "../../services/redux/modules/user/selector";
import {
  setDarkMode,
  setProfilePublic,
} from "../../services/redux/modules/user/thunk";
import { DarkModeType } from "../../services/redux/modules/user/types";
import { useAppDispatch } from "../../services/redux/tools";
import AccountInfos from "./AccountInfos";
import AllowRegistration from "./AllowRegistration";
import BlacklistArtist from "./BlacklistArtist";
import BlacklistPlaylist from "./BlacklistPlaylist";
import CountFeaturedArtists from "./CountFeaturedArtists";
import DateFormat from "./DateFormat";
import { dateFormats } from "./DateFormat/dateFormats";
import DeleteUser from "./DeleteUser";
import EnableAffinity from "./EnableAffinity";
import ExportHistory from "./ExportHistory";
import ExportLastfm from "./ExportLastfm";
import Importer from "./Importer";
import s from "./index.module.css";
import Language from "./Language";
import LikedSongsPlaylist from "./LikedSongsPlaylist";
import PublicToken from "./PublicToken";
import RelogToSpotify from "./RelogToSpotify";
import ServerLogs from "./ServerLogs";
import SetAdmin from "./SetAdmin";
import SpotifyAccountInfos from "./SpotifyAccountInfos";
import { StatMeasurement } from "./StatMeasurement";
import Timezone from "./Timezone";

type SheetKey =
  | "language"
  | "date"
  | "timezone"
  | "measurement"
  | "featured"
  | "import"
  | "export"
  | "lastfm"
  | "blacklist"
  | "liked"
  | "share"
  | "account"
  | "relog"
  | "accounts"
  | "registrations"
  | "affinity";

interface RowProps {
  title: string;
  subtitle?: ReactNode;
  value?: ReactNode;
  onClick?: () => void;
  to?: string;
  /** Control at the right instead of the chevron */
  control?: ReactNode;
}

function Row({ title, subtitle, value, onClick, to, control }: RowProps) {
  const content = (
    <>
      <span className={s.labels}>
        <span className={s.title}>{title}</span>
        {subtitle && <span className={s.subtitle}>{subtitle}</span>}
      </span>
      {value !== undefined && <span className={clsx("tr", s.value)}>{value}</span>}
      {control ?? <CaretRight size={16} aria-hidden className={s.chevron} />}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={s.row}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={s.row} onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className={s.row}>{content}</div>;
}

interface SwitchProps {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}

function Switch({ checked, label, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={clsx(s.switch, checked && s.switchon)}
      onClick={() => onChange(!checked)}>
      <span className={s.knob} />
    </button>
  );
}

function ThemeControl() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const dark = useSelector(selectDarkMode);
  const options: { value: DarkModeType; label: string }[] = [
    { value: "dark", label: t("settings.theme.dark") },
    { value: "light", label: t("settings.theme.light") },
    { value: "follow", label: t("settings.theme.system") },
  ];
  return (
    <div className={clsx(s.row, s.column)}>
      <span className={s.labels}>
        <span className={s.title}>{t("settings.theme.title")}</span>
        <span className={s.subtitle}>{t("settings.theme.help")}</span>
      </span>
      <div
        role="radiogroup"
        aria-label={t("settings.theme.title")}
        className={s.segmented}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={dark === option.value}
            className={clsx(s.segment, dark === option.value && s.segmenton)}
            onClick={() => dispatch(setDarkMode(option.value))}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.group}>
      <h2 className={clsx("cap", s.grouptitle)}>{title}</h2>
      {children}
    </section>
  );
}

function SettingsList() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const settings = useSelector(selectSettings);
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);
  const language = useSelector(selectLanguage);
  const dateFormat = useSelector(selectDateFormat);
  const timezone = useSelector(selectTimezone);
  const artists = useSelector(selectBlacklistedArtists);
  const playlists = useSelector(selectBlacklistedPlaylists);
  const accounts = useSelector(selectAccounts);
  const sme = useAPI(api.sme);
  const [open, setOpen] = useState<SheetKey | null>(null);

  if (!settings || !user) {
    return <DetailLoading label={t("settings.page.loading")} />;
  }

  const sheet = (key: SheetKey, title: string, content: ReactNode) => (
    <Sheet
      key={key}
      open={open === key}
      onClose={() => setOpen(null)}
      title={title}
      closable
      wide>
      <BareCardContext.Provider value>{content}</BareCardContext.Provider>
    </Sheet>
  );

  const languageName =
    language === "default"
      ? t("settings.language.follow_browser")
      : (SUPPORTED_LANGUAGES.find((l) => l.code === language)?.name ?? language);
  const dateName =
    dateFormat === "default"
      ? t("settings.date_format.follow_language")
      : (dateFormats.find((f) => f.code === dateFormat)?.name ?? dateFormat);
  const timezoneName =
    timezone === "follow" ? t("settings.timezone.default") : timezone;
  const blacklistCount = (artists?.length ?? 0) + playlists.length;

  if (isPublic) {
    return (
      <Group title={t("settings.groups.display")}>
        <ThemeControl />
      </Group>
    );
  }

  return (
    <>
      <Group title={t("settings.groups.display")}>
        <Row
          title={t("settings.language.title")}
          value={languageName}
          onClick={() => setOpen("language")}
        />
        <ThemeControl />
        <Row
          title={t("settings.date_format.title")}
          value={dateName}
          onClick={() => setOpen("date")}
        />
        <Row
          title={t("settings.timezone.title")}
          subtitle={t("settings.timezone.short_help")}
          value={timezoneName}
          onClick={() => setOpen("timezone")}
        />
      </Group>

      <Group title={t("settings.groups.statistics")}>
        <Row
          title={t("settings.stat_measurement.title")}
          onClick={() => setOpen("measurement")}
        />
        <Row
          title={t("settings.count_featured_artists.title")}
          onClick={() => setOpen("featured")}
        />
      </Group>

      <Group title={t("settings.groups.data")}>
        <Row
          title={t("settings.importer.row_title")}
          subtitle={t("settings.importer.row_help")}
          onClick={() => setOpen("import")}
        />
        <Row
          title={t("settings.export_history.title")}
          onClick={() => setOpen("export")}
        />
        <Row
          title={t("settings.export_lastfm.title")}
          subtitle={t("settings.export_lastfm.row_help")}
          onClick={() => setOpen("lastfm")}
        />
        <Row
          title={t("settings.blacklist.row_title")}
          subtitle={t("settings.blacklist.row_help")}
          value={
            blacklistCount > 0
              ? t("settings.blacklist.row_value", {
                  artists: t("settings.blacklist.artists", {
                    count: artists?.length ?? 0,
                  }),
                  playlists: t("settings.blacklist.playlists", {
                    count: playlists.length,
                  }),
                })
              : undefined
          }
          onClick={() => setOpen("blacklist")}
        />
        <Row
          title={t("liked_songs.title")}
          subtitle={t("settings.liked_row_help")}
          onClick={() => setOpen("liked")}
        />
      </Group>

      <Group title={t("settings.groups.sharing")}>
        <Row
          title={t("settings.profile_public")}
          subtitle={t("settings.profile_public_help")}
          control={
            <Switch
              checked={Boolean(user.settings.profilePublic)}
              label={t("community.settings.label")}
              onChange={(checked) => {
                dispatch(setProfilePublic(checked)).catch(console.error);
              }}
            />
          }
        />
        <Row
          title={t("settings.view_as")}
          subtitle={t("settings.view_as_help")}
          to="/community"
        />
        <Row
          title={t("settings.public_token.title")}
          onClick={() => setOpen("share")}
        />
      </Group>

      <Group title={t("settings.groups.account")}>
        <Row
          title={user.username}
          subtitle={
            user.admin
              ? t("settings.account_admin")
              : t("settings.account_user")
          }
          onClick={() => setOpen("account")}
        />
        <Row title={t("settings.relog_row")} onClick={() => setOpen("relog")} />
        <Link to="/logout" className={clsx(s.row, s.danger)}>
          {t("nav.logout")}
        </Link>
      </Group>

      {user.admin && (
        <Group title={t("settings.groups.admin")}>
          <Row
            title={t("settings.accounts")}
            subtitle={t("settings.accounts_help")}
            value={t("settings.accounts_count", { count: accounts.length })}
            onClick={() => setOpen("accounts")}
          />
          <Row
            title={t("settings.allow_registration.title")}
            onClick={() => setOpen("registrations")}
          />
          <Row
            title={t("settings.affinity.title")}
            onClick={() => setOpen("affinity")}
          />
          <Row title={t("settings.page.tabs.logs")} to="/settings/logs" />
        </Group>
      )}

      {sheet("language", t("settings.language.title"), <Language />)}
      {sheet("date", t("settings.date_format.title"), <DateFormat />)}
      {sheet("timezone", t("settings.timezone.title"), <Timezone />)}
      {sheet(
        "measurement",
        t("settings.stat_measurement.title"),
        <StatMeasurement />,
      )}
      {sheet(
        "featured",
        t("settings.count_featured_artists.title"),
        <CountFeaturedArtists />,
      )}
      {sheet("import", t("settings.importer.title"), <Importer />)}
      {sheet("export", t("settings.export_history.title"), <ExportHistory />)}
      {sheet("lastfm", t("settings.export_lastfm.title"), <ExportLastfm />)}
      {sheet(
        "blacklist",
        t("settings.blacklist.row_title"),
        <>
          <BlacklistArtist />
          <BlacklistPlaylist />
        </>,
      )}
      {sheet("liked", t("liked_songs.title"), <LikedSongsPlaylist />)}
      {sheet("share", t("settings.public_token.title"), <PublicToken />)}
      {sheet(
        "account",
        t("settings.account_infos.title"),
        <>
          <AccountInfos user={user} settings={settings} isPublic={isPublic} />
          {sme && <SpotifyAccountInfos spotifyAccount={sme} />}
        </>,
      )}
      {sheet("relog", t("settings.relog_row"), <RelogToSpotify />)}
      {sheet(
        "accounts",
        t("settings.accounts"),
        <>
          <SetAdmin />
          <DeleteUser />
        </>,
      )}
      {sheet(
        "registrations",
        t("settings.allow_registration.title"),
        <AllowRegistration settings={settings} />,
      )}
      {sheet(
        "affinity",
        t("settings.affinity.title"),
        <EnableAffinity settings={settings} />,
      )}
    </>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);

  if (!user) {
    return null;
  }

  return (
    <div>
      <Header title={t("settings.page.title")} hideInterval />
      <div className={s.content}>
        <Routes>
          <Route path="/account" element={<SettingsList />} />
          <Route
            path="/logs"
            element={
              user.admin && !isPublic ? (
                <div className={s.logs}>
                  <Link to="/settings/account" className={s.back}>
                    {t("settings.back")}
                  </Link>
                  <ServerLogs />
                </div>
              ) : null
            }
          />
          {/* The former tabs are now sections of the same page */}
          <Route path="*" element={<Navigate to="/settings/account" replace />} />
        </Routes>
      </div>
    </div>
  );
}
