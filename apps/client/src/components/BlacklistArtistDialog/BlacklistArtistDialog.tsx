import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, Button } from "@mui/material";
import {
  blacklistArtist,
  unblacklistArtist,
} from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import SimpleDialogContent from "../SimpleDialogContent";

interface BlacklistArtistDialogProps {
  artistId?: string;
  artistName?: string;
  blacklisted: boolean;
  onClose?: () => void;
}

export default function BlacklistArtistDialog({
  artistId,
  artistName,
  blacklisted,
  onClose,
}: BlacklistArtistDialogProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const doBlacklist = async () => {
    if (!artistId) {
      return;
    }
    await dispatch(blacklistArtist(artistId));
    onClose?.();
  };

  const doUnblacklist = async () => {
    if (!artistId) {
      return undefined;
    }
    await dispatch(unblacklistArtist(artistId));
    onClose?.();
  };

  return (
    <>
      <Dialog
        title={t("blacklist.confirm_title", { name: artistName })}
        open={Boolean(artistId) && !blacklisted}
        onClose={onClose}>
        <DialogContent>
          <SimpleDialogContent
            message={t("blacklist.confirm_message")}
            actions={
              <Button variant="contained" color="error" onClick={doBlacklist}>
                {t("blacklist.confirm_button", { name: artistName })}
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
      <Dialog
        title={t("blacklist.unconfirm_title", { name: artistName })}
        open={Boolean(artistId) && blacklisted}
        onClose={onClose}>
        <DialogContent>
          <SimpleDialogContent
            message={t("blacklist.unconfirm_message")}
            actions={
              <Button variant="contained" color="error" onClick={doUnblacklist}>
                {t("blacklist.unconfirm_button", { name: artistName })}
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
