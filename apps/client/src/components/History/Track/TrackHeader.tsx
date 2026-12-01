import { useTranslation } from "react-i18next";
import Text from "../../Text";
import { GridRowWrapper } from "../../Grid";
import { useMobile } from "../../../services/hooks/hooks";
import s from "./index.module.css";
import { trackGrid } from "./TrackGrid";

export default function TrackHeader() {
  const { t } = useTranslation();
  const [isMobile, isTablet] = useMobile();

  const columns = [
    { ...trackGrid.cover, node: <div /> },
    {
      ...trackGrid.title,
      node: <Text size="normal">{t("history.columns.title")}</Text>,
    },
    {
      ...trackGrid.album,
      node: !isTablet && (
        <Text size="normal">{t("history.columns.album")}</Text>
      ),
    },
    {
      ...trackGrid.duration,
      node: !isMobile && (
        <Text size="normal">{t("history.columns.duration")}</Text>
      ),
    },
    {
      ...trackGrid.listened,
      node: !isMobile && (
        <Text size="normal">{t("history.columns.listened_at")}</Text>
      ),
    },
    { ...trackGrid.option, node: !isMobile && <div className="center" /> },
  ];

  return <GridRowWrapper className={s.header} columns={columns} />;
}
