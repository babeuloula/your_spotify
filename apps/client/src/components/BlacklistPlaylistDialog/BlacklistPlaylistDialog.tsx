import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, Button } from "@mui/material";
import {
  blacklistPlaylist,
  unblacklistPlaylist,
} from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import SimpleDialogContent from "../SimpleDialogContent";

interface BlacklistPlaylistDialogProps {
  playlistId?: string;
  playlistName?: string;
  blacklisted: boolean;
  onClose?: () => void;
}

export default function BlacklistPlaylistDialog({
  playlistId,
  playlistName,
  blacklisted,
  onClose,
}: BlacklistPlaylistDialogProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const doBlacklist = async () => {
    if (!playlistId) {
      return;
    }
    await dispatch(blacklistPlaylist(playlistId));
    onClose?.();
  };

  const doUnblacklist = async () => {
    if (!playlistId) {
      return;
    }
    await dispatch(unblacklistPlaylist(playlistId));
    onClose?.();
  };

  return (
    <>
      <Dialog
        title={t("playlists.blacklist.confirm_title", { name: playlistName })}
        open={Boolean(playlistId) && !blacklisted}
        onClose={onClose}>
        <DialogContent>
          <SimpleDialogContent
            message={t("playlists.blacklist.confirm_message")}
            actions={
              <Button variant="contained" color="error" onClick={doBlacklist}>
                {t("playlists.blacklist.confirm_button", {
                  name: playlistName,
                })}
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
      <Dialog
        title={t("playlists.blacklist.unconfirm_title", {
          name: playlistName,
        })}
        open={Boolean(playlistId) && blacklisted}
        onClose={onClose}>
        <DialogContent>
          <SimpleDialogContent
            message={t("playlists.blacklist.unconfirm_message")}
            actions={
              <Button variant="contained" color="error" onClick={doUnblacklist}>
                {t("playlists.blacklist.unconfirm_button", {
                  name: playlistName,
                })}
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
