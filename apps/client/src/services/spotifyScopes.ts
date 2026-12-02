import { useCallback } from "react";
import i18n from "./i18n";
import { alertMessage } from "./redux/modules/message/reducer";
import { useAppDispatch } from "./redux/tools";

const HINT_SHOWN_KEY = "spotify-scope-hint-shown";

// Error code of the server when the Spotify authorization of the user lacks
// a permission added after they logged in.
export const isSpotifyScopeMissing = (error: any) =>
  error?.response?.data?.code === "SPOTIFY_SCOPE_MISSING";

const hintAlreadyShown = () => {
  try {
    return sessionStorage.getItem(HINT_SHOWN_KEY) === "true";
  } catch {
    return false;
  }
};

const markHintShown = () => {
  try {
    sessionStorage.setItem(HINT_SHOWN_KEY, "true");
  } catch {
    // Not persisted, the hint may be shown again after a reload
  }
};

// Shows, once per session, a discreet hint to log in again with Spotify
export function useSpotifyScopeHint() {
  const dispatch = useAppDispatch();

  return useCallback(() => {
    if (hintAlreadyShown()) {
      return;
    }
    markHintShown();
    dispatch(
      alertMessage({
        level: "info",
        message: i18n.t("spotify_scopes.reconnect_hint"),
      }),
    );
  }, [dispatch]);
}
