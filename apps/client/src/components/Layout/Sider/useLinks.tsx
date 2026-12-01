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
  AutoAwesome,
  AutoAwesomeOutlined,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { selectAffinityEnabled } from "../../../services/redux/modules/settings/selector";
import { compact } from "../../../services/tools";
import { SiderCategory } from "./types";

export function useLinks() {
  const { t } = useTranslation();
  const affinityEnabled = useSelector(selectAffinityEnabled);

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
      ],
    },
    affinityEnabled
      ? {
          label: t("sider.with_people"),
          items: [
            {
              label: t("sider.affinity"),
              link: "/collaborative/affinity",
              icon: <MusicNoteOutlined />,
              iconOn: <MusicNote />,
              restrict: "guest",
            },
          ],
        }
      : undefined,
    {
      label: t("sider.settings_category"),
      items: [
        {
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
      ],
    },
  ]);
  return result;
}
