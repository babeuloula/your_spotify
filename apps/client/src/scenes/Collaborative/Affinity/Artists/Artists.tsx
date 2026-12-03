import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { api } from "../../../../services/apis/api";
import { useAPI } from "../../../../services/hooks/hooks";
import { getImage } from "../../../../services/tools";
import { CollaborativeMode } from "../../../../services/types";
import AffinityResults, { useAffinityQuery } from "../AffinityResults";

export default function Artists() {
  const { t } = useTranslation();
  const { mode } = useParams();
  const { ids, realIds, start, end } = useAffinityQuery();
  const result = useAPI(
    api.collaborativeBestArtists,
    ids,
    start,
    end,
    mode as CollaborativeMode,
  );

  return (
    <AffinityResults
      title={t("affinity.results.title_artist")}
      mode={mode ?? ""}
      realIds={realIds}
      start={start}
      end={end}
      items={
        result?.map((res) => ({
          key: res.artist.id,
          image: getImage(res.artist),
          round: true,
          title: res.artist.name,
          to: `/artist/${res.artist.id}`,
          shares: res,
        })) ?? null
      }
    />
  );
}
