import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import {
  DetailLoading,
  DetailNotFound,
} from "../../components/design/DetailLoading";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import TrackStats from "./TrackStats";

export default function TrackStatsWrapper() {
  const { t } = useTranslation();
  const params = useParams();
  const stats = useAPI(api.getTrackStats, params.id || "");

  if (stats === null) {
    return <DetailLoading label={t("track.loading")} />;
  }
  if ("code" in stats || !params.id) {
    return <DetailNotFound text={t("track.not_found")} />;
  }
  return <TrackStats trackId={params.id} stats={stats} />;
}
