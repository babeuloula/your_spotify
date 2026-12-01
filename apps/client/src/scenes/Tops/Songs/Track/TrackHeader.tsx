import { useTranslation } from "react-i18next";
import Text from "../../../../components/Text";
import { useMobile } from "../../../../services/hooks/hooks";
import { GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { useTrackGrid } from "./TrackGrid";

export default function TrackHeader() {
  const { t } = useTranslation();
  const [isMobile, isTablet] = useMobile();

  const trackGrid = useTrackGrid();

  const columns = [
    { ...trackGrid.cover, node: <div aria-label="cover" /> },
    {
      ...trackGrid.title,
      node: (
        <Text element="div" size="normal">
          {t("tops.columns.title")}
        </Text>
      ),
    },
    {
      ...trackGrid.album,
      node: !isTablet && (
        <Text element="div" size="normal">
          {t("tops.columns.album_name")}
        </Text>
      ),
    },
    {
      ...trackGrid.duration,
      node: !isMobile && (
        <Text element="div" size="normal">
          {t("tops.columns.duration")}
        </Text>
      ),
    },
    {
      ...trackGrid.count,
      node: (
        <div className={s.count}>
          <Text element="div" size="normal">
            {t("tops.columns.count")}
          </Text>
        </div>
      ),
    },
    {
      ...trackGrid.total,
      node: !isMobile && (
        <div className={s.total}>
          <Text element="div" size="normal">
            {t("tops.columns.total")}
          </Text>
        </div>
      ),
    },
    {
      ...trackGrid.options,
      node: !isMobile && <div aria-label="option-menu" />,
    },
  ];

  return <GridRowWrapper columns={columns} className={s.header} />;
}
