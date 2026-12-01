import { CircularProgress } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import FullscreenCentered from "../../components/FullscreenCentered";
import Text from "../../components/Text";
import ArtistStats from "./ArtistStats";

export default function ArtistStatsWrapper() {
  const { t } = useTranslation();
  const params = useParams();
  const { interval } = useSelector(selectRawIntervalDetail);
  const stats = useAPI(
    api.getArtistStats,
    params.id || "",
    interval.start,
    interval.end,
  );

  if (stats === null) {
    return (
      <FullscreenCentered>
        <CircularProgress />
        <div>
          <Text element="h3" size="normal">
            {t("artist.loading")}
          </Text>
        </div>
      </FullscreenCentered>
    );
  }

  if ("code" in stats || !params.id) {
    return (
      <FullscreenCentered>
        <Text element="h3" size="normal">
          {t("artist.not_found")}
        </Text>
      </FullscreenCentered>
    );
  }

  return <ArtistStats artistId={params.id} stats={stats} />;
}
