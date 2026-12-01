import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useIsGuest } from "../../services/hooks/hooks";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import { PlaylistContext } from "../../services/redux/modules/playlist/types";
import { useAppDispatch } from "../../services/redux/tools";

interface AddToPlaylistProps {
  context: PlaylistContext;
}

export default function AddToPlaylist({ context }: AddToPlaylistProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const isGuest = useIsGuest();

  const add = () => {
    dispatch(setPlaylistContext(context));
  };

  if (isGuest) {
    return null;
  }

  return <Button onClick={add}>{t("playlist.create")}</Button>;
}
