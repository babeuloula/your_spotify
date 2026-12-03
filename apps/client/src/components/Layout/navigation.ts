import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { api } from "../../services/apis/api";
import { useConditionalAPI } from "../../services/hooks/hooks";
import { selectAffinityEnabled } from "../../services/redux/modules/settings/selector";
import { selectUser } from "../../services/redux/modules/user/selector";
import { compact } from "../../services/tools";

export interface NavLink {
  label: string;
  link: string;
}

export interface NavSection {
  label: string;
  links: NavLink[];
}

export const isLinkActive = (pathname: string, link: string) =>
  link === "/"
    ? pathname === "/"
    : pathname === link || pathname.startsWith(`${link}/`);

/** Pages reached from the "Tops" tab */
export const TOP_LINKS = [
  "/top/songs",
  "/top/artists",
  "/top/albums",
  "/top/genres",
  "/top/playlists",
];

/**
 * The sections of the app, as listed by the desktop sidebar. The mobile tab
 * bar shows the main ones and puts the others in its "More" sheet.
 */
export function useNavigation() {
  const { t } = useTranslation();
  const affinityEnabled = useSelector(selectAffinityEnabled);
  const user = useSelector(selectUser);
  const isGuest = Boolean(user?.isGuest);
  // Guests cannot browse the other users of the instance
  const [profiles] = useConditionalAPI(Boolean(user && !isGuest), api.community);
  const communityEnabled = !isGuest && (profiles?.length ?? 0) > 0;
  const affinityAllowed = !isGuest && affinityEnabled;

  const general: NavSection = {
    label: t("nav.general"),
    links: [
      { label: t("nav.home"), link: "/" },
      { label: t("nav.sessions"), link: "/sessions" },
      { label: t("nav.wrapped"), link: "/wrapped" },
      { label: t("nav.all_stats"), link: "/all" },
    ],
  };
  const tops: NavSection = {
    label: t("nav.tops"),
    links: [
      { label: t("nav.songs"), link: "/top/songs" },
      { label: t("nav.artists"), link: "/top/artists" },
      { label: t("nav.albums"), link: "/top/albums" },
      { label: t("nav.genres"), link: "/top/genres" },
      { label: t("nav.playlists"), link: "/top/playlists" },
    ],
  };
  const withOthers: NavSection | undefined =
    communityEnabled || affinityAllowed
      ? {
          label: t("nav.with_others"),
          links: compact([
            communityEnabled
              ? { label: t("nav.community"), link: "/community" }
              : undefined,
            affinityAllowed
              ? { label: t("nav.affinity"), link: "/collaborative/affinity" }
              : undefined,
          ]),
        }
      : undefined;

  // Secondary pages, in the "More" sheet of the mobile tab bar
  const more: NavLink[] = compact([
    { label: t("nav.sessions"), link: "/sessions" },
    { label: t("nav.wrapped"), link: "/wrapped" },
    ...(withOthers?.links ?? []),
    { label: t("nav.settings"), link: "/settings/account" },
  ]);

  return {
    sections: compact([general, tops, withOthers]),
    more,
    communityEnabled,
  };
}
