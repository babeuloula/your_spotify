import { useTranslation } from "react-i18next";
import Text from "../../../../components/Text";
import { GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { useAlbumGrid } from "./AlbumGrid";
import { useMobile } from "../../../../services/hooks/hooks";

export default function AlbumHeader() {
  const { t } = useTranslation();
  const [isMobile] = useMobile();
  const albumGrid = useAlbumGrid();

  const columns = [
    { ...albumGrid.cover, node: <div /> },
    {
      ...albumGrid.title,
      node: <Text size="normal">{t("tops.columns.album_name")}</Text>,
    },
    {
      ...albumGrid.count,
      node: <Text size="normal">{t("tops.columns.count")}</Text>,
    },
    {
      ...albumGrid.total,
      node: !isMobile && (
        <Text size="normal" className="center">
          {t("tops.columns.total")}
        </Text>
      ),
    },
  ];

  return <GridRowWrapper columns={columns} className={s.header} />;
}
