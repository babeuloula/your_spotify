import { useTranslation } from "react-i18next";
import Text from "../../../../components/Text";
import { useMobile } from "../../../../services/hooks/hooks";
import { GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { usePlaylistGrid } from "./PlaylistGrid";

export default function PlaylistHeader() {
  const { t } = useTranslation();
  const [isMobile] = useMobile();
  const playlistGrid = usePlaylistGrid();

  const columns = [
    { ...playlistGrid.rank, node: <div /> },
    { ...playlistGrid.cover, node: <div /> },
    {
      ...playlistGrid.title,
      node: <Text size="normal">{t("playlists.column")}</Text>,
    },
    {
      ...playlistGrid.count,
      node: <Text size="normal">{t("tops.columns.count")}</Text>,
    },
    {
      ...playlistGrid.total,
      node: !isMobile && (
        <Text className="center" size="normal">
          {t("tops.columns.total")}
        </Text>
      ),
    },
    { ...playlistGrid.options, node: <div /> },
  ];

  return <GridRowWrapper columns={columns} className={s.header} />;
}
