import { Tooltip } from "@mui/material";
import { ArrowCircleUp } from "@phosphor-icons/react";
import clsx from "clsx";
import { CopyToClipboard } from "react-copy-to-clipboard";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { useShareLink } from "../../../services/hooks/hooks";
import { useNavigate } from "../../../services/hooks/useNavigate";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import {
  selectUpdateAvailable,
  selectVersion,
} from "../../../services/redux/modules/settings/selector";
import {
  selectUser,
  selectViewAs,
} from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SiderSearch from "../../SiderSearch";
import { SpotifyAttribution } from "../../SpotifyLink";
import { isLinkActive, useNavigation } from "../navigation";
import s from "./index.module.css";

/** Desktop navigation, fixed on the left */
export default function Sidebar() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const viewAs = useSelector(selectViewAs);
  const version = useSelector(selectVersion);
  const updateAvailable = useSelector(selectUpdateAvailable);
  const shareLink = useShareLink();
  const { sections } = useNavigation();

  if (!user) {
    return null;
  }

  const onShareCopied = () => {
    dispatch(
      user.publicToken
        ? alertMessage({ level: "info", message: t("sider.copied_share_link") })
        : alertMessage({ level: "error", message: t("sider.no_public_token") }),
    );
  };

  const navLink = (label: string, link: string) => {
    const active = isLinkActive(pathname, link);
    return (
      <Link
        key={link}
        to={link}
        className={clsx(s.link, active && s.active)}
        aria-current={active ? "page" : undefined}>
        {label}
      </Link>
    );
  };

  return (
    <nav className={s.root} aria-label={t("nav.label")}>
      <Link to="/" className={clsx("d", s.title)}>
        your_spotify
      </Link>
      <SiderSearch
        showShortcut
        onTrackClick={(track) => navigate(`/song/${track.id}`)}
        onAlbumClick={(album) => navigate(`/album/${album.id}`)}
        onArtistClick={(artist) => navigate(`/artist/${artist.id}`)}
      />
      {sections.map((section) => (
        <div key={section.label} className={s.section}>
          <span className={clsx("cap", s.sectionlabel)}>{section.label}</span>
          {section.links.map((link) => navLink(link.label, link.link))}
        </div>
      ))}
      <div className={clsx(s.section, s.footer)}>
        {/* The share link would point to the logged user's own stats */}
        {!viewAs && shareLink && (
          <CopyToClipboard text={shareLink} onCopy={onShareCopied}>
            <button type="button" className={s.link}>
              {t("nav.share")}
            </button>
          </CopyToClipboard>
        )}
        {navLink(t("nav.settings"), "/settings/account")}
        <Link to="/logout" className={s.link}>
          {t("nav.logout")}
        </Link>
        <Link to="/settings/account" className={clsx(s.link, s.user)}>
          <span className={clsx("d", s.avatar)} aria-hidden="true">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <span className="tr">{user.username}</span>
        </Link>
      </div>
      <div className={s.meta}>
        {version && <span className="tn">v{version}</span>}
        {updateAvailable && (
          <Tooltip title={t("sider.update_available")}>
            <a
              className={s.update}
              href="https://github.com/babeuloula/your_spotify/releases"
              target="_blank"
              rel="noreferrer"
              aria-label={t("sider.update_available")}>
              <ArrowCircleUp size={18} weight="fill" />
            </a>
          </Tooltip>
        )}
      </div>
      <SpotifyAttribution className={s.attribution} />
    </nav>
  );
}
