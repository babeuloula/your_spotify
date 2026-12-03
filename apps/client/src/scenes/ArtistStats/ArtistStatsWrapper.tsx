import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import ArtistStats from "./ArtistStats";
import s from "./wrapper.module.css";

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
      <div aria-busy="true" aria-label={t("artist.loading")}>
        <span className={clsx("sk", s.hero)} />
        <div className={s.lines}>
          <span className={clsx("sk", s.cap)} />
          <span className={clsx("sk", s.title)} />
          <span className={clsx("sk", s.line)} />
        </div>
      </div>
    );
  }

  if ("code" in stats || !params.id) {
    return <p className={s.notfound}>{t("artist.not_found")}</p>;
  }

  return <ArtistStats artistId={params.id} stats={stats} />;
}
