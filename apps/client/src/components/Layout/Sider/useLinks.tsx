import {
  Home,
  HomeOutlined,
  BarChart,
  BarChartOutlined,
  MusicNote,
  MusicNoteOutlined,
  Album,
  AlbumOutlined,
  Person,
  PersonOutlined,
  Settings,
  SettingsOutlined,
  ExitToApp,
  Share,
  ShareOutlined,
  Speed,
  SpeedOutlined,
  Category,
  CategoryOutlined,
  QueueMusic,
  QueueMusicOutlined,
  AutoAwesome,
  AutoAwesomeOutlined,
  People,
  PeopleOutlined,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { api } from "../../../services/apis/api";
import { useConditionalAPI } from "../../../services/hooks/hooks";
import { selectAffinityEnabled } from "../../../services/redux/modules/settings/selector";
import {
  selectUser,
  selectViewAs,
} from "../../../services/redux/modules/user/selector";
import { compact } from "../../../services/tools";
import { SiderCategory } from "./types";

export function useLinks() {
  const { t } = useTranslation();
  const affinityEnabled = useSelector(selectAffinityEnabled);
  const user = useSelector(selectUser);
  const viewAs = useSelector(selectViewAs);
  // Guests cannot browse the other users of the instance
  const [profiles] = useConditionalAPI(
    Boolean(user && !user.isGuest),
    api.community,
  );
  const communityEnabled = (profiles?.length ?? 0) > 0;

  const result: Array<SiderCategory> = compact([
    {
      label: t("sider.general"),
      items: [
        {
          label: t("sider.home"),
          link: "/",
          icon: <HomeOutlined />,
          iconOn: <Home />,
        },
        {
          label: t("sider.longest_sessions"),
          link: "/sessions",
          icon: <SpeedOutlined />,
          iconOn: <Speed />,
        },
        {
          label: t("sider.wrapped"),
          link: "/wrapped",
          icon: <AutoAwesomeOutlined />,
          iconOn: <AutoAwesome />,
        },
        {
          label: t("sider.all_stats"),
          link: "/all",
          icon: <BarChartOutlined />,
          iconOn: <BarChart />,
        },
      ],
    },
    {
      label: t("sider.tops"),
      items: [
        {
          label: t("sider.top_songs"),
          link: "/top/songs",
          icon: <MusicNoteOutlined />,
          iconOn: <MusicNote />,
        },
        {
          label: t("sider.top_artists"),
          link: "/top/artists",
          icon: <PersonOutlined />,
          iconOn: <Person />,
        },
        {
          label: t("sider.top_albums"),
          link: "/top/albums",
          icon: <AlbumOutlined />,
          iconOn: <Album />,
        },
        {
          label: t("sider.top_genres"),
          link: "/top/genres",
          icon: <CategoryOutlined />,
          iconOn: <Category />,
        },
        {
          label: t("sider.top_playlists"),
          link: "/top/playlists",
          icon: <QueueMusicOutlined />,
          iconOn: <QueueMusic />,
        },
      ],
    },
    affinityEnabled || communityEnabled
      ? {
          label: t("sider.with_people"),
          items: compact([
            affinityEnabled
              ? {
                  label: t("sider.affinity"),
                  link: "/collaborative/affinity",
                  icon: <MusicNoteOutlined />,
                  iconOn: <MusicNote />,
                  restrict: "guest" as const,
                }
              : undefined,
            communityEnabled
              ? {
                  label: t("community.sider"),
                  link: "/community",
                  icon: <PeopleOutlined />,
                  iconOn: <People />,
                  restrict: "guest" as const,
                }
              : undefined,
          ]),
        }
      : undefined,
    {
      label: t("sider.settings_category"),
      items: compact([
        // The share link would point to the logged user's own stats
        viewAs
          ? undefined
          : {
              label: t("sider.share"),
              link: "/share",
              icon: <ShareOutlined />,
              iconOn: <Share />,
            },
        {
          label: t("sider.settings"),
          link: "/settings/account",
          icon: <SettingsOutlined />,
          iconOn: <Settings />,
        },
        {
          label: t("sider.logout"),
          link: "/logout",
          icon: <ExitToApp />,
          iconOn: <ExitToApp />,
        },
      ]),
    },
  ]);
  return result;
}
