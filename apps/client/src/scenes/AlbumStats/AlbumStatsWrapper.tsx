import { CircularProgress } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import AlbumStats from "./AlbumStats";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import FullscreenCentered from "../../components/FullscreenCentered";
import Text from "../../components/Text";

export default function AlbumStatsWrapper() {
  const { t } = useTranslation();
  const params = useParams();
  const stats = useAPI(api.getAlbumStats, params.id || "");

  if (stats === null) {
    return (
      <FullscreenCentered>
        <CircularProgress />
        <div>
          <Text element="h3" size="big">
            {t("album.loading")}
          </Text>
        </div>
      </FullscreenCentered>
    );
  }

  if ("code" in stats || !params.id) {
    return (
      <FullscreenCentered>
        <Text element="h3" size="big">
          {t("album.not_found")}
        </Text>
      </FullscreenCentered>
    );
  }

  return <AlbumStats stats={stats} />;
}
