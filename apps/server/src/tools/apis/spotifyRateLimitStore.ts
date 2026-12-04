import {
  getPrivateData,
  setSpotifyRateLimitedUntil,
} from "../../database/queries/privateData";
import { logger } from "../logger";
import { spotifyHttpClientFactory } from "./queuedHttpClient.providers";

/**
 * Long Spotify rate limits (Retry-After of hours) only lived in memory: after
 * a restart the server called Spotify again right away, the interrupted import
 * restarted a minute later and Spotify blocked the app again. The end of the
 * rate limit is now stored and restored at startup.
 */
export async function restoreSpotifyRateLimit() {
  spotifyHttpClientFactory.onLongRateLimit((rateLimitedUntil) => {
    setSpotifyRateLimitedUntil(new Date(rateLimitedUntil)).catch((e) =>
      logger.warn("Could not store the Spotify rate limit", e),
    );
  });
  const privateData = await getPrivateData();
  const until = privateData?.spotifyRateLimitedUntil?.getTime() ?? 0;
  if (until > Date.now()) {
    spotifyHttpClientFactory.restoreRateLimit(until);
    logger.warn(
      `Spotify rate limit restored: no request to Spotify until ${new Date(
        until,
      ).toISOString()}`,
    );
  }
}
