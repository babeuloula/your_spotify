import { Button } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";

import {
  selectIsPublic,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { getSpotifyLogUrl } from "../../services/tools";
import Dialog from "../Dialog";
import SimpleDialogContent from "../SimpleDialogContent";

// Spotify expires authorizations after six months, so prompting at one month
// leaves five months of margin for the user to open the dashboard.
const PROPOSE_REFRESH_AFTER_DAYS = 30;
const DISMISSED_KEY = "spotify-auth-refresh-dismissed";

export default function SpotifyAuthRefreshDialog() {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem(DISMISSED_KEY) === "true",
  );

  if (!user || user.isGuest || isPublic || dismissed) {
    return null;
  }

  // Set by the server when Spotify rejected a refresh and the tokens were
  // discarded.
  const tokenDiscarded = Boolean(user.spotifyReauthRequired);

  // Accounts that authorized before this field existed have no date, they only
  // get prompted once their tokens are actually discarded.
  const authAgeDays = user.spotifyAuthDate
    ? Math.floor(
        (Date.now() - new Date(user.spotifyAuthDate).getTime()) /
          (1000 * 60 * 60 * 24),
      )
    : undefined;
  if (
    !tokenDiscarded &&
    (authAgeDays === undefined || authAgeDays < PROPOSE_REFRESH_AFTER_DAYS)
  ) {
    return null;
  }

  const dismiss = () => {
    sessionStorage.setItem(DISMISSED_KEY, "true");
    setDismissed(true);
  };

  return (
    <Dialog
      open
      maxWidth="sm"
      title={t("spotify_auth_refresh.title")}
      onClose={dismiss}>
      <SimpleDialogContent
        message={
          tokenDiscarded
            ? t("spotify_auth_refresh.expired")
            : t("spotify_auth_refresh.old", { count: authAgeDays })
        }
        actions={
          <>
            <Button onClick={dismiss}>
              {t("spotify_auth_refresh.later")}
            </Button>
            <Button variant="contained" href={getSpotifyLogUrl()}>
              {t("spotify_auth_refresh.refresh")}
            </Button>
          </>
        }
      />
    </Dialog>
  );
}
