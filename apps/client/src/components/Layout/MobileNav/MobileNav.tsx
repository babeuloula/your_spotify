import { useState } from "react";
import { Drawer } from "@mui/material";
import {
  ChartBar,
  DotsThree,
  House,
  Icon,
  ListNumbers,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { useNavigate } from "../../../services/hooks/useNavigate";
import { selectUser } from "../../../services/redux/modules/user/selector";
import SiderSearch from "../../SiderSearch";
import { isLinkActive, TOP_LINKS, useNavigation } from "../navigation";
import s from "./index.module.css";

type Tab = "home" | "tops" | "stats" | "search" | "more";

function activeTab(pathname: string): Tab {
  // The full history is reached from the home page
  if (pathname === "/" || isLinkActive(pathname, "/history")) {
    return "home";
  }
  // Detail pages are reached from the rankings
  if (
    TOP_LINKS.some((link) => isLinkActive(pathname, link)) ||
    ["/artist", "/album", "/song"].some((link) => isLinkActive(pathname, link))
  ) {
    return "tops";
  }
  if (isLinkActive(pathname, "/all")) {
    return "stats";
  }
  return "more";
}

interface TabItemProps {
  label: string;
  icon: Icon;
  active: boolean;
  to?: string;
  onClick?: () => void;
}

function TabItem({ label, icon: TabIcon, active, to, onClick }: TabItemProps) {
  const content = (
    <>
      <TabIcon size={24} weight={active ? "fill" : "regular"} aria-hidden />
      {label}
    </>
  );
  const className = clsx(s.tab, active && s.active);
  if (to) {
    return (
      <Link
        to={to}
        className={className}
        aria-current={active ? "page" : undefined}
        onClick={onClick}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  );
}

/** Tab bar of the mobile layout, with the "More" sheet and the search */
export default function MobileNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const { more } = useNavigation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  if (!user) {
    return null;
  }

  const tab: Tab = searchOpen ? "search" : moreOpen ? "more" : activeTab(pathname);

  return (
    <>
      <nav className={s.root} aria-label={t("nav.label")}>
        <TabItem label={t("nav.home")} icon={House} active={tab === "home"} to="/" />
        <TabItem
          label={t("nav.tops")}
          icon={ListNumbers}
          active={tab === "tops"}
          to="/top/songs"
        />
        <TabItem
          label={t("nav.stats")}
          icon={ChartBar}
          active={tab === "stats"}
          to="/all"
        />
        <TabItem
          label={t("nav.search")}
          icon={MagnifyingGlass}
          active={tab === "search"}
          onClick={() => setSearchOpen(true)}
        />
        <TabItem
          label={t("nav.more")}
          icon={DotsThree}
          active={tab === "more"}
          onClick={() => setMoreOpen(true)}
        />
      </nav>
      <SiderSearch
        hideInput
        showShortcut={false}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onTrackClick={(track) => navigate(`/song/${track.id}`)}
        onAlbumClick={(album) => navigate(`/album/${album.id}`)}
        onArtistClick={(artist) => navigate(`/artist/${artist.id}`)}
      />
      <Drawer
        anchor="bottom"
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        slotProps={{ paper: { className: s.sheet } }}>
        <div className={s.grab} aria-hidden="true" />
        <nav aria-label={t("nav.more")}>
          {more.map((link) => {
            const active = isLinkActive(pathname, link.link);
            return (
              <Link
                key={link.link}
                to={link.link}
                className={clsx(s.option, active && s.optionactive)}
                aria-current={active ? "page" : undefined}
                onClick={() => setMoreOpen(false)}>
                {link.label}
              </Link>
            );
          })}
          <Link
            to="/logout"
            className={s.option}
            onClick={() => setMoreOpen(false)}>
            {t("nav.logout")}
          </Link>
        </nav>
      </Drawer>
    </>
  );
}
