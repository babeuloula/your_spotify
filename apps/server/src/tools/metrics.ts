import { Gauge, Counter, collectDefaultMetrics } from "prom-client";

import { getAllUsers } from "../database/queries/user";
import { spotifyHttpClientFactory } from "./apis/queuedHttpClient.providers";

export class Metrics {
  static httpRequestsTotal = new Counter({
    name: "http_requests_total",
    help: "Total number of HTTP requests",
    labelNames: ["method", "endpoint", "status"] as const,
  });

  static httpRequestDurationNanoseconds = new Gauge({
    name: "http_request_duration_nanoseconds",
    help: "Duration of HTTP requests in nanoseconds",
    labelNames: ["method", "endpoint", "status"] as const,
  });

  static importsTotal = new Counter({
    name: "imports_total",
    help: "Total number of imports",
    labelNames: ["type", "user", "status"] as const,
  });

  static ingestedTracksTotal = new Counter({
    name: "ingested_tracks_total",
    help: "Total number of ingested tracks from Spotify API",
    labelNames: ["user"] as const,
  });

  static ingestedAlbumsTotal = new Counter({
    name: "ingested_albums_total",
    help: "Total number of ingested albums from Spotify API",
    labelNames: ["user"] as const,
  });

  static ingestedArtistsTotal = new Counter({
    name: "ingested_artists_total",
    help: "Total number of ingested artists from Spotify API",
    labelNames: ["user"] as const,
  });

  // Status of the connection to the Spotify API, for alerting (upstream #602)
  static lastSuccessfulSyncTimestampSeconds = new Gauge({
    name: "last_successful_sync_timestamp_seconds",
    help: "Unix time of the last successful Spotify sync of a user",
    labelNames: ["user", "username"] as const,
  });

  static spotifyReauthRequired = new Gauge({
    name: "spotify_reauth_required",
    help: "1 when the user must reconnect their Spotify account, 0 otherwise",
    labelNames: ["user", "username"] as const,
  });

  static spotifyRateLimitedUntilTimestampSeconds = new Gauge({
    name: "spotify_rate_limited_until_timestamp_seconds",
    help:
      "Unix time until which Spotify rate limits the server, 0 when it does not",
    collect() {
      const remainingMs = spotifyHttpClientFactory.getRateLimitRemainingMs();
      this.set(remainingMs > 0 ? (Date.now() + remainingMs) / 1000 : 0);
    },
  });

  static setSyncSucceeded(user: string, username: string) {
    Metrics.lastSuccessfulSyncTimestampSeconds.set(
      { user, username },
      Date.now() / 1000,
    );
    // A sync can only succeed with a valid authorization
    Metrics.spotifyReauthRequired.set({ user, username }, 0);
  }

  static setReauthRequired(user: string, username: string, value: boolean) {
    Metrics.spotifyReauthRequired.set({ user, username }, value ? 1 : 0);
  }

  // Seeds the per-user Spotify status from the database at startup, so
  // accounts that already need a reconnection show up before the first sync
  static async initFromDatabase() {
    const users = await getAllUsers(true);
    for (const user of users) {
      Metrics.setReauthRequired(
        user._id.toString(),
        user.username,
        Boolean(user.spotifyReauthRequired) || !user.refreshToken,
      );
    }
  }

  // Drops every series of a deleted user, whatever its username label
  static async removeUser(user: string) {
    for (const gauge of [
      Metrics.lastSuccessfulSyncTimestampSeconds,
      Metrics.spotifyReauthRequired,
    ]) {
      const { values } = await gauge.get();
      for (const { labels } of values) {
        if (labels.user === user) {
          gauge.remove(labels);
        }
      }
    }
  }
}

collectDefaultMetrics();
