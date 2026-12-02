import { MongoServerSelectionError } from "mongodb";

import { getCloseTrackId, getUser, getUserCount } from "../database";
import { BlacklistReason, Infos } from "../database/schemas/info";
import { RecentlyPlayedTrack } from "../database/schemas/track";
import { User } from "../database/schemas/user";
import { HttpError } from "../tools/apis/queueHttpClient";
import { pickPrimaryArtist } from "../tools/artists";
import { SpotifyAPI } from "../tools/apis/spotifyApi";
import { SpotifyReauthRequiredError } from "../tools/errors/Spotify";
import { logger } from "../tools/logger";
import { Metrics } from "../tools/metrics";
import { retryPromise, uniq, wait } from "../tools/misc";
import { getTracksAlbumsArtists, storeIterationOfLoop } from "./dbTools";
import { getPlaylistIdFromContext, refreshPlaylists } from "./playlists";

const RETRY = 10;

const loop = async (user: User) => {
  logger.info(`[${user.username}]: refreshing...`);

  // No early return on a missing access token: checkToken either refreshes it
  // or flags the account as needing a reconnection. Returning here left those
  // accounts silently untracked, even when a refresh could still have worked.
  const url = `/me/player/recently-played?after=${
    user.lastTimestamp - 1000 * 60 * 60 * 2
  }`;
  const spotifyApi = new SpotifyAPI(user._id.toString());

  const items: RecentlyPlayedTrack[] = [];
  let nextUrl = url;

  do {
    const response = await retryPromise(
      () => spotifyApi.raw(nextUrl),
      RETRY,
      30,
    );
    const { data } = response;
    items.push(...data.items);
    nextUrl = data.next;
  } while (nextUrl);

  const lastTimestamp = Date.now();

  if (items.length === 0) {
    logger.info(`[${user.username}]: no new music`);
    return;
  }

  const spotifyTracks = items.map((e) => e.track);
  const { tracks, albums, artists, tracksBySpotifyId } =
    await getTracksAlbumsArtists(user._id.toString(), spotifyTracks);
  const infos: Omit<Infos, "owner">[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    const track = tracksBySpotifyId.get(item.track.id);
    if (!track) {
      continue;
    }
    const date = new Date(item.played_at);
    const duplicate = await getCloseTrackId(
      user._id.toString(),
      track.id,
      date,
      30,
    );
    if (duplicate.length === 0) {
      const primaryArtist = pickPrimaryArtist(item.track.artists);
      if (!primaryArtist) {
        continue;
      }
      const playlistId = getPlaylistIdFromContext(item.context);
      const blacklistedBy: BlacklistReason[] = [];
      if (user.settings.blacklistedArtists.includes(primaryArtist.id)) {
        blacklistedBy.push("artist");
      }
      if (
        playlistId &&
        (user.settings.blacklistedPlaylists ?? []).includes(playlistId)
      ) {
        blacklistedBy.push("playlist");
      }
      infos.push({
        played_at: new Date(item.played_at),
        durationMs: item.track.duration_ms,
        albumId: item.track.album.id,
        primaryArtistId: primaryArtist.id,
        artistIds: item.track.artists.map((e) => e.id),
        id: track.id,
        ...(item.context
          ? { contextType: item.context.type, contextUri: item.context.uri }
          : {}),
        ...(playlistId ? { playlistId } : {}),
        ...(blacklistedBy.length > 0 ? { blacklistedBy } : {}),
      });
    }
  }
  await storeIterationOfLoop(
    user._id.toString(),
    lastTimestamp,
    tracks,
    albums,
    artists,
    infos,
  );
  logger.info(
    `[${user.username}]: ${tracks.length} tracks, ${albums.length} albums, ${artists.length} artists`,
  );

  // Names of the playlists listened from. Not critical: a failure must not
  // fail the sync, missing names are fetched again on the next one.
  const playlistIds = uniq(
    infos.flatMap((info) => (info.playlistId ? [info.playlistId] : [])),
  );
  try {
    await refreshPlaylists(spotifyApi, playlistIds);
  } catch (error) {
    logger.error(`[${user.username}]: could not fetch playlists`, error);
  }
};

const WAIT_MS = 120 * 1000;

export const dbLoop = async () => {
  // return;

  while (true) {
    try {
      const nbUsers = await getUserCount();
      logger.info(`[DbLoop] starting for ${nbUsers} users`);
      for (let i = 0; i < nbUsers; i += 1) {
        const users = await getUser(i);
        for (const us of users) {
          try {
            await loop(us);
            Metrics.setSyncSucceeded(us._id.toString(), us.username);
          } catch (error) {
            logger.error(`[${us.username}]: Error during refresh`, error);
            if (error instanceof SpotifyReauthRequiredError) {
              continue;
            }
            if (error instanceof HttpError) {
              logger.info("Response of failed request", error.message);
              continue;
            }
            logger.info(
              "There appears to be issues with either your internet connection or Spotify",
            );
          }
        }
      }
    } catch (error) {
      logger.error(error);
      if (error instanceof MongoServerSelectionError) {
        logger.error("Exiting because mongo is unreachable");
        process.exit(1);
      }
    }
    await wait(WAIT_MS);
  }
};
