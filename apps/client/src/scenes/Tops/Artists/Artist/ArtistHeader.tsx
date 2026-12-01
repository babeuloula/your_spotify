import { useTranslation } from "react-i18next";
import Text from "../../../../components/Text";
import { useMobile } from "../../../../services/hooks/hooks";
import { GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { useArtistGrid } from "./ArtistGrid";

export default function ArtistHeader() {
  const { t } = useTranslation();
  const [isMobile, isTablet] = useMobile();
  const artistGrid = useArtistGrid();

  const columns = [
    { ...artistGrid.cover, node: <div /> },
    {
      ...artistGrid.title,
      node: <Text size="normal">{t("tops.columns.artist_name")}</Text>,
    },
    {
      ...artistGrid.genres,
      node: !isTablet && <Text size="normal">{t("tops.columns.genres")}</Text>,
    },
    {
      ...artistGrid.count,
      node: <Text size="normal">{t("tops.columns.count")}</Text>,
    },
    {
      ...artistGrid.total,
      node: !isMobile && (
        <Text className="center" size="normal">
          {t("tops.columns.total")}
        </Text>
      ),
    },
  ];

  return <GridRowWrapper columns={columns} className={s.header} />;
}
