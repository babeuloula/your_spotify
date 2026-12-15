import { useEffect } from "react";
import { refreshNow } from "../intervals";
import { refreshClock } from "../redux/modules/user/reducer";
import { useAppDispatch } from "../redux/tools";

// The server fetches the new listenings from Spotify every 2 minutes
const REFRESH_EVERY_MS = 2 * 60 * 1000;
// Coming back to the tab refreshes right away, unless it was just done
const MIN_REFRESH_GAP_MS = 60 * 1000;

/**
 * Keeps the displayed stats up to date while the app stays open: moves the
 * rolling periods forward and fetches the data again, only while the tab is
 * visible
 */
export function useAutoRefresh() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let lastRefresh = Date.now();

    const refresh = () => {
      const date = new Date();
      lastRefresh = date.getTime();
      refreshNow(date);
      dispatch(refreshClock(lastRefresh));
    };

    const isVisible = () => document.visibilityState === "visible";

    const timer = window.setInterval(() => {
      if (isVisible()) {
        refresh();
      }
    }, REFRESH_EVERY_MS);

    const onVisibilityChange = () => {
      if (isVisible() && Date.now() - lastRefresh >= MIN_REFRESH_GAP_MS) {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [dispatch]);
}
