import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  DetailLoading,
  DetailNotFound,
} from "../../components/design/DetailLoading";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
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
    return <DetailLoading label={t("artist.loading")} />;
  }
  if ("code" in stats || !params.id) {
    return <DetailNotFound text={t("artist.not_found")} />;
  }
  return <ArtistStats artistId={params.id} stats={stats} />;
}
