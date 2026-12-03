import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import AddToPlaylist from "../../../../components/AddToPlaylist";
import { DEFAULT_PLAYLIST_NB } from "../../../../components/PlaylistDialog/PlaylistDialog";
import { api } from "../../../../services/apis/api";
import { useAPI } from "../../../../services/hooks/hooks";
import { PlaylistContext } from "../../../../services/redux/modules/playlist/types";
import { getImage } from "../../../../services/tools";
import { CollaborativeMode } from "../../../../services/types";
import AffinityResults, { useAffinityQuery } from "../AffinityResults";

export default function Songs() {
  const { t } = useTranslation();
  const { mode } = useParams();
  const { ids, realIds, start, end } = useAffinityQuery();
  const result = useAPI(
    api.collaborativeBestSongs,
    ids,
    start,
    end,
    mode as CollaborativeMode,
  );

  const context: PlaylistContext = {
    type: "affinity",
    interval: { start: start.getTime(), end: end.getTime() },
    nb: DEFAULT_PLAYLIST_NB,
    userIds: realIds,
    mode: mode as CollaborativeMode,
  };

  return (
    <AffinityResults
      title={t("affinity.results.title_song")}
      mode={mode ?? ""}
      realIds={realIds}
      start={start}
      end={end}
      actions={<AddToPlaylist context={context} />}
      items={
        result?.map((res) => ({
          key: res.track.id,
          image: getImage(res.album),
          title: res.track.name,
          to: `/song/${res.track.id}`,
          subtitle: res.artist.name,
          shares: res,
        })) ?? null
      }
    />
  );
}
