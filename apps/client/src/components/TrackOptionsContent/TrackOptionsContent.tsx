import { useTranslation } from "react-i18next";
import { useMobile } from "../../services/hooks/hooks";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import {
  playTrack,
  queueTrack,
} from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import { Track } from "../../services/types";
import { MenuItem } from "../ui/MenuItem/MenuItem";

interface TrackOptionsContentProps {
  onClose: () => void;
  track: Track;
}

export default function TrackOptionsContent({
  onClose,
  track,
}: TrackOptionsContentProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [isMobile] = useMobile();

  const add = () => {
    onClose();
    dispatch(setPlaylistContext({ type: "specific", songIds: [track.id] }));
  };

  const play = () => {
    dispatch(playTrack(track.id)).catch(console.error);
  };

  const queue = () => {
    onClose();
    dispatch(queueTrack(track.id)).catch(console.error);
  };

  return (
    <>
      {isMobile && (
        <MenuItem onClick={play}>{t("track_options.play")}</MenuItem>
      )}
      <MenuItem onClick={queue}>{t("track_options.add_to_queue")}</MenuItem>
      <MenuItem onClick={add}>{t("track_options.add_to_playlist")}</MenuItem>
    </>
  );
}
