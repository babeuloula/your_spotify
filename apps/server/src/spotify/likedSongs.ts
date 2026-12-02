import { Types } from "mongoose";

import {
  getLikedSongsSyncUsers,
  getUserFromField,
  resetRunningLikedSongsSyncs,
  updateLikedSongsSync,
} from "../database";
import { LikedSongsSyncError, User } from "../database/schemas/user";
import { LIKED_SONGS_COVER_BASE64 } from "../tools/apis/likedSongsCover";
import { HttpError } from "../tools/apis/queueHttpClient";
import { spotifyHttpClientFactory } from "../tools/apis/queuedHttpClient.providers";
import { SpotifyAPI } from "../tools/apis/spotifyApi";
import { getForbiddenCode } from "../tools/apis/spotifyErrors";
import { SpotifyReauthRequiredError } from "../tools/errors/Spotify";
import { logger } from "../tools/logger";
import { uniq, wait } from "../tools/misc";

// Hour (server time) after which the daily sync of each user is due
const SYNC_HOUR = 3;
const CHECK_EVERY_MS = 10 * 60 * 1000;
const PLAYLIST_DESCRIPTION =
  "My liked songs, kept in sync every night by Your Spotify.";

// Users whose sync is running, so that it never runs twice at the same time
const running = new Set<string>();

const toErrorCode = (error: unknown): LikedSongsSyncError => {
  if (error instanceof SpotifyReauthRequiredError) {
    return "SPOTIFY_REAUTH_REQUIRED";
  }
  if (error instanceof HttpError && error.status === 429) {
    return "SPOTIFY_RATE_LIMITED";
  }
  if (getForbiddenCode(error) === "SPOTIFY_SCOPE_MISSING") {
    return "SPOTIFY_SCOPE_MISSING";
  }
  return "UNKNOWN";
};

// Id of the playlist, created if it does not exist anymore. Deleting a
// playlist on Spotify only unfollows it, hence the check on the followed ones.
const ensurePlaylist = async (api: SpotifyAPI, user: User) => {
  const current = user.likedSongsSync?.playlistId;
  if (current) {
    const playlists = await api.playlists();
    if (playlists.some((playlist) => playlist.id === current)) {
      return current;
    }
  }
  const id = await api.createPlaylist(`Liked songs • ${user.username}`, [], {
    public: true,
    description: PLAYLIST_DESCRIPTION,
  });
  await updateLikedSongsSync(user._id, { playlistId: id });
  logger.info(`[${user.username}]: created liked songs playlist ${id}`);
  try {
    await api.uploadPlaylistCover(id, LIKED_SONGS_COVER_BASE64);
  } catch (error) {
    // Cosmetic, the playlist works without its cover
    logger.warn(
      `[${user.username}]: could not set the liked songs playlist cover`,
      error,
    );
  }
  return id;
};

const runSync = async (user: User) => {
  const api = new SpotifyAPI(user._id.toString());
  try {
    const playlistId = await ensurePlaylist(api, user);
    const liked = uniq(await api.savedTrackIds());
    const current = await api.playlistTrackIds(playlistId);

    const likedSet = new Set(liked);
    const currentSet = new Set(current);
    const toRemove = uniq(current.filter((id) => !likedSet.has(id)));
    // Most recently liked first, like in the Spotify app
    const toAdd = liked.filter((id) => !currentSet.has(id));

    if (toRemove.length > 0) {
      await api.removeFromPlaylist(playlistId, toRemove);
    }
    if (toAdd.length > 0) {
      await api.addToPlaylist(playlistId, toAdd, 0);
    }
    await updateLikedSongsSync(user._id, {
      status: "idle",
      error: null,
      lastSyncAt: new Date(),
      trackCount: liked.length,
    });
    logger.info(
      `[${user.username}]: liked songs playlist synced, ${toAdd.length} added, ${toRemove.length} removed, ${liked.length} in total`,
    );
  } catch (error) {
    logger.error(`[${user.username}]: could not sync liked songs`, error);
    await updateLikedSongsSync(user._id, {
      status: "failed",
      error: toErrorCode(error),
    });
  }
};

// Starts the sync of the user if it is enabled and not already running.
// Resolves once the sync is marked as running, `done` resolves when it is
// over (it never rejects).
export const startLikedSongsSync = async (userId: Types.ObjectId) => {
  const key = userId.toString();
  if (running.has(key)) {
    return { started: false, done: Promise.resolve() };
  }
  running.add(key);
  try {
    const user = await getUserFromField("_id", userId, false);
    if (!user?.likedSongsSync?.enabled) {
      running.delete(key);
      return { started: false, done: Promise.resolve() };
    }
    await updateLikedSongsSync(userId, {
      status: "syncing",
      error: null,
      lastAttemptAt: new Date(),
    });
    const done = runSync(user)
      .catch((error) => {
        logger.error(`[${user.username}]: liked songs sync crashed`, error);
      })
      .finally(() => {
        running.delete(key);
      });
    return { started: true, done };
  } catch (error) {
    running.delete(key);
    throw error;
  }
};

// Last time the daily sync was due
const lastScheduledRun = (now: Date) => {
  const date = new Date(now);
  date.setHours(SYNC_HOUR, 0, 0, 0);
  if (date.getTime() > now.getTime()) {
    date.setDate(date.getDate() - 1);
  }
  return date;
};

// Syncs, once a day after SYNC_HOUR, the liked songs playlist of the users who
// enabled it. A failed sync is tried again the next day (or manually), so that
// a missing permission does not hammer Spotify.
export const likedSongsLoop = async () => {
  try {
    await resetRunningLikedSongsSyncs();
  } catch (error) {
    logger.error("[LikedSongs] could not reset interrupted syncs", error);
  }

  while (true) {
    try {
      // Spotify asked to wait: the other requests come first
      if (spotifyHttpClientFactory.getRateLimitRemainingMs() === 0) {
        const users = await getLikedSongsSyncUsers();
        for (const user of users) {
          const now = new Date();
          const lastAttemptAt = user.likedSongsSync?.lastAttemptAt;
          if (lastAttemptAt && lastAttemptAt >= lastScheduledRun(now)) {
            continue;
          }
          try {
            const { done } = await startLikedSongsSync(user._id);
            // One user at a time, to spread the requests
            await done;
          } catch (error) {
            logger.error(
              `[${user.username}]: could not start the liked songs sync`,
              error,
            );
          }
        }
      }
    } catch (error) {
      logger.error("[LikedSongs] error in the sync loop", error);
    }
    await wait(CHECK_EVERY_MS);
  }
};
