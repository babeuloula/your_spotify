import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { api } from "../../../../services/apis/api";
import { useAPI } from "../../../../services/hooks/hooks";
import { getImage } from "../../../../services/tools";
import { CollaborativeMode } from "../../../../services/types";
import AffinityResults, { useAffinityQuery } from "../AffinityResults";

export default function Albums() {
  const { t } = useTranslation();
  const { mode } = useParams();
  const { ids, realIds, start, end } = useAffinityQuery();
  const result = useAPI(
    api.collaborativeBestAlbums,
    ids,
    start,
    end,
    mode as CollaborativeMode,
  );

  return (
    <AffinityResults
      title={t("affinity.results.title_album")}
      mode={mode ?? ""}
      realIds={realIds}
      start={start}
      end={end}
      items={
        result?.map((res) => ({
          key: res.album.id,
          image: getImage(res.album),
          title: res.album.name,
          to: `/album/${res.album.id}`,
          subtitle: res.artist.name,
          shares: res,
        })) ?? null
      }
    />
  );
}
