import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import {
  DetailLoading,
  DetailNotFound,
} from "../../components/design/DetailLoading";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import AlbumStats from "./AlbumStats";

export default function AlbumStatsWrapper() {
  const { t } = useTranslation();
  const params = useParams();
  const stats = useAPI(api.getAlbumStats, params.id || "");

  if (stats === null) {
    return <DetailLoading label={t("album.loading")} />;
  }
  if ("code" in stats || !params.id) {
    return <DetailNotFound text={t("album.not_found")} />;
  }
  return <AlbumStats stats={stats} />;
}
