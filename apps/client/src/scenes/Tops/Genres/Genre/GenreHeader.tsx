import { useTranslation } from "react-i18next";
import Text from "../../../../components/Text";
import { useMobile } from "../../../../services/hooks/hooks";
import { GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { useGenreGrid } from "./GenreGrid";

export default function GenreHeader() {
  const { t } = useTranslation();
  const [isMobile, isTablet] = useMobile();
  const genreGrid = useGenreGrid();

  const columns = [
    { ...genreGrid.rank, node: <div /> },
    {
      ...genreGrid.title,
      node: <Text size="normal">{t("tops.columns.genre")}</Text>,
    },
    {
      ...genreGrid.artists,
      node: !isTablet && (
        <Text size="normal">{t("tops.columns.top_artists")}</Text>
      ),
    },
    {
      ...genreGrid.count,
      node: <Text size="normal">{t("tops.columns.count")}</Text>,
    },
    {
      ...genreGrid.total,
      node: !isMobile && (
        <Text className="center" size="normal">
          {t("tops.columns.total")}
        </Text>
      ),
    },
  ];

  return <GridRowWrapper columns={columns} className={s.header} />;
}
