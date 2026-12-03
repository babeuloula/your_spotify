import { Request, Response, Router } from "express";
import { z } from "zod";

import {
  getTrackBySpotifyId,
  getSongs,
  getSongsPer,
  getMostListenedSongs,
  getMostListenedArtist,
  getTimePer,
  albumDateRatio,
  featRatio,
  differentArtistsPer,
  getAlbumDecades,
  getDayRepartition,
  getDiscovery,
  getRanksOf,
  getWeekdayHourRepartition,
  getBestArtistsPer,
  getLongestListeningSession,
  getBest,
  getBestGenres,
  ItemType,
  getBestOfHour,
  getMostListenedSongOfArtist,
  getArtists,
  deleteUserInfos,
  getHistoryExport,
  HistoryExportItem,
} from "../database";
import {
  CollaborativeMode,
  getCollaborativeBestAlbums,
  getCollaborativeBestArtists,
  getCollaborativeBestSongs,
} from "../database/queries/collaborative";
import { getBestPlaylists } from "../database/queries/playlist";
import { getWrapped } from "../database/queries/wrapped";
import { SPOTIFY_PLAYER_COMMANDS } from "../tools/apis/spotifyApi";
import { sendSpotifyError } from "../tools/apis/spotifyErrors";
import { DateFormatter, intervalToDisplay } from "../tools/date";
import { getFollowedArtists } from "../tools/followedArtistsCache";
import { logger } from "../tools/logger";
import {
  affinityAllowed,
  isLoggedOrGuest,
  logged,
  validate,
  withHttpClient,
} from "../tools/middleware";
import { uniq } from "../tools/misc";
import { statsCache } from "../tools/statsCache";
import { SpotifyRequest, LoggedRequest, Timesplit } from "../tools/types";
import { toDate, toNumber } from "../tools/zod";

export const router = Router();

// Cache the stats of the logged user (or guest). Not the history (cheap,
// paginated, deletable, exported as a stream), the playlists (Spotify API)
// nor the collaborative stats. Nor the live Spotify data (followed artists,
// player).
router.get(
  /^\/(?!gethistory|history|playlists|collaborative\/|following\/|player(\/|$))/,
  isLoggedOrGuest,
  statsCache,
);

const playSchema = z.object({ id: z.string() });

// Plays the track now ("play") or adds it to the queue ("queue") on the
// active Spotify device of the logged user.
const playerAction =
  (action: "play" | "queue") => async (req: Request, res: Response) => {
    const { client } = req as SpotifyRequest;
    const { id } = validate(req.body, playSchema);

    try {
      const track = await getTrackBySpotifyId(id);

      if (!track) {
        res.status(400).end();
        return;
      }
      if (action === "play") {
        await client.playTrack(track.uri);
      } else {
        await client.queueTrack(track.uri);
      }
      res.status(200).end();
    } catch (e) {
      if (e.response) {
        logger.error(e.response.data);
        res.status(400).send(e.response.data.error);
        return;
      }
      throw e;
    }
  };

router.post("/play", logged, withHttpClient, playerAction("play"));

router.post("/queue", logged, withHttpClient, playerAction("queue"));

// What the logged user is listening to right now, 204 if nothing
router.get("/player", logged, withHttpClient, async (req, res) => {
  const { client } = req as SpotifyRequest;

  res.setHeader("Cache-Control", "private, no-store");
  let state;
  try {
    state = await client.playbackState();
  } catch (e) {
    if (!sendSpotifyError(res, e)) {
      throw e;
    }
    return;
  }
  const item = state?.item;
  if (!state || !item) {
    res.status(204).end();
    return;
  }

  const known = item.id
    ? await getTrackBySpotifyId(item.id).select({ _id: 1 }).lean()
    : null;
  const disallows = state.actions?.disallows;
  res.status(200).send({
    isPlaying: state.is_playing,
    progressMs: state.progress_ms ?? 0,
    device: state.device
      ? { name: state.device.name, type: state.device.type }
      : null,
    track: {
      id: item.id,
      name: item.name,
      durationMs: item.duration_ms,
      artists: item.artists.map(({ id, name }) => ({ id, name })),
      album: {
        id: item.album.id,
        name: item.album.name,
        images: item.album.images,
      },
      // Has a page here (/song/:id)
      known: Boolean(known),
    },
    disallows: {
      pausing: Boolean(disallows?.pausing),
      resuming: Boolean(disallows?.resuming),
      skippingNext: Boolean(disallows?.skipping_next),
      skippingPrev: Boolean(disallows?.skipping_prev),
    },
  });
});

const playerCommandSchema = z.object({
  command: z.enum(SPOTIFY_PLAYER_COMMANDS),
});

router.post("/player/:command", logged, withHttpClient, async (req, res) => {
  const { client } = req as SpotifyRequest;
  const { command } = validate(req.params, playerCommandSchema);

  try {
    await client.playerCommand(command);
    res.status(204).end();
  } catch (e) {
    if (!sendSpotifyError(res, e)) {
      throw e;
    }
  }
});

const MAX_FOLLOWING_IDS = 200;
const spotifyIdRegex = /^[0-9A-Za-z]{22}$/;

const followingArtistsSchema = z.object({
  // Comma separated Spotify ids, the invalid ones are ignored
  ids: z
    .string()
    .transform((ids) =>
      uniq(ids.split(",").filter((id) => spotifyIdRegex.test(id))),
    )
    .pipe(z.array(z.string()).max(MAX_FOLLOWING_IDS)),
});

// Which of the given artists the logged user follows on Spotify. Uses the
// Spotify authorization of the logged user, so it is not available to guests
// nor when viewing the stats of another user (`logged` ignores viewAs).
router.get(
  "/following/artists",
  logged,
  withHttpClient,
  async (req, res) => {
    const { client, user } = req as LoggedRequest & SpotifyRequest;
    const { ids } = validate(req.query, followingArtistsSchema);

    res.setHeader("Cache-Control", "private, no-store");
    try {
      const followed = await getFollowedArtists(
        user._id.toString(),
        ids,
        (missing) => client.followsArtists(missing),
      );
      res.status(200).send({ followed });
    } catch (e) {
      if (!sendSpotifyError(res, e)) {
        throw e;
      }
    }
  },
);

const gethistorySchema = z.object({
  number: z.preprocess(toNumber, z.number().max(20)),
  offset: z.preprocess(toNumber, z.number()),
  start: z.preprocess(toDate, z.date().optional()),
  end: z.preprocess(toDate, z.date().optional()),
});

router.get("/gethistory", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { number, offset, start, end } = validate(req.query, gethistorySchema);

  const tracks = await getSongs(
    user._id.toString(),
    offset,
    number,
    start && end ? { start, end } : undefined,
  );
  res.status(200).send(tracks);
});

// Maximum number of plays that can be deleted in a single request
const MAX_DELETED_PLAYS = 500;

const deleteHistorySchema = z.object({
  ids: z
    .array(z.string().regex(/^[0-9a-f]{24}$/i))
    .min(1)
    .max(MAX_DELETED_PLAYS),
});

// `logged` only accepts the session cookie: guests using a public token can't
// delete anything
router.delete("/history", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { ids } = validate(req.body, deleteHistorySchema);

  const deleted = await deleteUserInfos(user._id.toString(), ids);
  res.status(200).send({ deleted });
});

// Same field names as Spotify's extended streaming history so that the file can
// be imported again with the "full privacy" importer. ms_played is the
// duration of the track, the actual listening time is not known.
const toExportItem = (info: HistoryExportItem) => {
  const artistsById = new Map(info.artists.map((a) => [a.id, a]));
  const artists = (info.artistIds ?? [])
    .map((id) => artistsById.get(id))
    .filter((a) => a !== undefined);
  const primaryArtist =
    (info.primaryArtistId && artistsById.get(info.primaryArtistId)) ||
    artists[0];
  return {
    ts: info.played_at.toISOString(),
    ms_played: info.durationMs ?? 0,
    master_metadata_track_name: info.track?.name ?? null,
    master_metadata_album_artist_name: primaryArtist?.name ?? null,
    master_metadata_album_album_name: info.album?.name ?? null,
    spotify_track_uri: info.track?.uri ?? `spotify:track:${info.id}`,
    // Not part of Spotify's format
    artist_names: artists.map((a) => a.name),
    spotify_artist_uris: artists.map((a) => a.uri),
    spotify_album_uri: info.album?.uri ?? null,
  };
};

const waitForDrain = (res: Response) =>
  new Promise<void>((resolve) => {
    const done = () => {
      res.off("drain", done);
      res.off("close", done);
      resolve();
    };
    res.on("drain", done);
    res.on("close", done);
  });

// Streams the whole history of the logged user as a JSON array
router.get("/history/export", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const items = getHistoryExport(user._id.toString());
  const date = new Date().toISOString().slice(0, 10);

  res.status(200);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="your_spotify_history_${date}.json"`,
  );
  res.setHeader("Cache-Control", "no-store");

  try {
    res.write("[");
    let first = true;
    for await (const info of items) {
      if (res.destroyed) {
        break;
      }
      const line = JSON.stringify(toExportItem(info));
      if (!res.write(`${first ? "\n" : ",\n"}${line}`)) {
        await waitForDrain(res);
      }
      first = false;
    }
    if (!res.destroyed) {
      res.end("\n]\n");
    }
  } catch (e) {
    logger.error(e);
    // Headers are already sent, make the download fail instead of producing
    // a truncated file that looks valid
    res.destroy();
  } finally {
    // Stops the generator, which closes its database cursor
    await items.return(undefined);
  }
});

const interval = z.object({
  start: z.preprocess(toDate, z.date()),
  end: z.preprocess(
    toDate,
    z.date().default(() => new Date()),
  ),
});

const intervalPerSchema = z.object({
  start: z.preprocess(toDate, z.date()),
  end: z.preprocess(
    toDate,
    z.date().default(() => new Date()),
  ),
  timeSplit: z.nativeEnum(Timesplit).default(Timesplit.day),
});

router.get("/listened_to", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const result = await getSongsPer(user, start, end);
  if (result.length > 0) {
    res.status(200).send({ count: result[0].count });
    return;
  }
  res.status(200).send({ count: 0 });
});

router.get("/most_listened", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getMostListenedSongs(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/most_listened_artist", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getMostListenedArtist(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/songs_per", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getSongsPer(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/time_per", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getTimePer(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/album_date_ratio", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await albumDateRatio(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/feat_ratio", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await featRatio(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/different_artists_per", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await differentArtistsPer(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/time_per_hour_of_day", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const result = await getDayRepartition(user, start, end);
  res.status(200).send(result);
});

router.get("/weekday_hour", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const result = await getWeekdayHourRepartition(user, start, end);
  res.status(200).send(result);
});

router.get("/discovery", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getDiscovery(user, start, end, timeSplit);
  res.status(200).send(result);
});

router.get("/album_decades", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const result = await getAlbumDecades(user, start, end);
  res.status(200).send(result);
});

router.get("/best_artists_per", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, timeSplit } = validate(req.query, intervalPerSchema);

  const result = await getBestArtistsPer(user, start, end, timeSplit);
  res.status(200).send(result);
});

const intervalPerSchemaNbOffset = z.object({
  start: z.preprocess(toDate, z.date()),
  end: z.preprocess(
    toDate,
    z.date().default(() => new Date()),
  ),
  nb: z.preprocess(toNumber, z.number().min(1).max(30)),
  offset: z.preprocess(toNumber, z.number().min(0).default(0)),
});

const topSchema = intervalPerSchemaNbOffset.extend({
  order: z.enum(["asc", "desc"]).default("desc"),
});

router.get("/top/songs", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, nb, offset, order } = validate(req.query, topSchema);

  const result = await getBest(
    ItemType.track,
    user,
    start,
    end,
    nb,
    offset,
    order,
  );
  res.status(200).send(result);
});

router.get("/top/artists", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, nb, offset, order } = validate(req.query, topSchema);

  const result = await getBest(
    ItemType.artist,
    user,
    start,
    end,
    nb,
    offset,
    order,
  );
  res.status(200).send(result);
});

router.get("/top/albums", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, nb, offset, order } = validate(req.query, topSchema);

  const result = await getBest(
    ItemType.album,
    user,
    start,
    end,
    nb,
    offset,
    order,
  );
  res.status(200).send(result);
});

const ranksSchema = z.object({
  start: z.preprocess(toDate, z.date()),
  end: z.preprocess(
    toDate,
    z.date().default(() => new Date()),
  ),
  ids: z
    .string()
    .transform((ids) => ids.split(",").filter(Boolean))
    .pipe(z.array(z.string()).max(100)),
});

const rankItemTypes = {
  songs: ItemType.track,
  artists: ItemType.artist,
  albums: ItemType.album,
} as const;

// Ranks of items over a period (the previous one, for the evolution)
router.get("/top/:type/ranks", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { type } = validate(
    req.params,
    z.object({ type: z.enum(["songs", "artists", "albums"]) }),
  );
  const { start, end, ids } = validate(req.query, ranksSchema);

  const result = await getRanksOf(rankItemTypes[type], user, start, end, ids);
  res.status(200).send(result);
});

router.get("/top/genres", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, nb, offset } = validate(
    req.query,
    intervalPerSchemaNbOffset,
  );

  const result = await getBestGenres(user, start, end, nb, offset);
  res.status(200).send(result);
});

router.get("/top/playlists", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end, nb, offset } = validate(
    req.query,
    intervalPerSchemaNbOffset,
  );

  const result = await getBestPlaylists(user, start, end, nb, offset);
  res.status(200).send(result);
});

const collaborativeSchema = intervalPerSchema.merge(
  z.object({
    otherIds: z.array(z.string()).min(1),
    mode: z.nativeEnum(CollaborativeMode),
  }),
);

export function normalizeOtherIdsQuery(query: any) {
  if (query["otherIds[]"]) {
    query.otherIds = Array.isArray(query["otherIds[]"])
      ? query["otherIds[]"]
      : [query["otherIds[]"]];
    delete query["otherIds[]"];
  }
  return query;
}

router.get(
  "/collaborative/top/songs",
  logged,
  affinityAllowed,
  async (req, res) => {
    const normalizedQuery = normalizeOtherIdsQuery(req.query);
    const { user } = req as LoggedRequest;
    const { start, end, otherIds, mode } = validate(
      normalizedQuery,
      collaborativeSchema,
    );
    const result = await getCollaborativeBestSongs(
      [user._id.toString(), ...otherIds.filter((e) => e.length > 0)],
      start,
      end,
      mode,
      50,
    );
    res.status(200).send(result);
  },
);

router.get(
  "/collaborative/top/albums",
  logged,
  affinityAllowed,
  async (req, res) => {
    const normalizedQuery = normalizeOtherIdsQuery(req.query);
    const { user } = req as LoggedRequest;
    const { start, end, otherIds, mode } = validate(
      normalizedQuery,
      collaborativeSchema,
    );

    const result = await getCollaborativeBestAlbums(
      [user._id.toString(), ...otherIds],
      start,
      end,
      mode,
    );
    res.status(200).send(result);
  },
);

router.get(
  "/collaborative/top/artists",
  logged,
  affinityAllowed,
  async (req, res) => {
    const normalizedQuery = normalizeOtherIdsQuery(req.query);
    const { user } = req as LoggedRequest;
    const { start, end, otherIds, mode } = validate(
      normalizedQuery,
      collaborativeSchema,
    );

    const result = await getCollaborativeBestArtists(
      [user._id.toString(), ...otherIds],
      start,
      end,
      mode,
    );
    res.status(200).send(result);
  },
);

router.get("/top/hour-repartition/songs", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const tracks = await getBestOfHour(ItemType.track, user, start, end);
  res.status(200).send(tracks);
});

router.get(
  "/top/hour-repartition/albums",
  isLoggedOrGuest,
  async (req, res) => {
    const { user } = req as LoggedRequest;
    const { start, end } = validate(req.query, interval);

    const albums = await getBestOfHour(ItemType.album, user, start, end);
    res.status(200).send(albums);
  },
);

router.get(
  "/top/hour-repartition/artists",
  isLoggedOrGuest,
  async (req, res) => {
    const { user } = req as LoggedRequest;
    const { start, end } = validate(req.query, interval);

    const artists = await getBestOfHour(ItemType.artist, user, start, end);
    res.status(200).send(artists);
  },
);

router.get("/top/sessions", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, interval);

  const result = await getLongestListeningSession(
    user._id.toString(),
    start,
    end,
  );
  res.status(200).send(result);
});

const wrappedSchema = z.object({
  year: z.preprocess(toNumber, z.number().int().min(1970).max(9999)),
});

router.get("/wrapped", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { year } = validate(req.query, wrappedSchema);

  const result = await getWrapped(user, year);
  res.status(200).send(result);
});

router.get("/playlists", logged, withHttpClient, async (req, res) => {
  const { client, user } = req as LoggedRequest & SpotifyRequest;

  const playlists = await client.playlists();
  res
    .status(200)
    .send(playlists.filter((playlist) => playlist.owner.id === user.spotifyId));
});

const createPlaylistBase = z.object({
  playlistId: z.string().optional(),
  name: z.string().optional(),
  sortKey: z.string().default("count"),
});

const createPlaylistFromTop = z.object({
  type: z.literal("top"),
  interval: z.object({
    start: z.preprocess(toDate, z.date()),
    end: z.preprocess(
      toDate,
      z.date().default(() => new Date()),
    ),
  }),
  nb: z.number(),
  minCount: z.number().int().min(1).max(100_000).optional(),
});

const createPlaylistFromAffinity = z.object({
  type: z.literal("affinity"),
  interval: z.object({
    start: z.preprocess(toDate, z.date()),
    end: z.preprocess(
      toDate,
      z.date().default(() => new Date()),
    ),
  }),
  nb: z.number(),
  userIds: z.array(z.string()),
  mode: z.nativeEnum(CollaborativeMode),
});

const createPlaylistFromSpecific = z.object({
  type: z.literal("specific"),
  songIds: z.array(z.string()),
});

const createPlaylistFromArtistTop = z.object({
  type: z.literal("top-artist"),
  nb: z.number(),
  artistId: z.string(),
});

const createPlaylist = z.discriminatedUnion("type", [
  createPlaylistBase.merge(createPlaylistFromTop),
  createPlaylistBase.merge(createPlaylistFromSpecific),
  createPlaylistBase.merge(createPlaylistFromAffinity),
  createPlaylistBase.merge(createPlaylistFromArtistTop),
]);

router.post("/playlist/create", logged, withHttpClient, async (req, res) => {
  const { client, user } = req as LoggedRequest & SpotifyRequest;
  const body = validate(req.body, createPlaylist);

  if (!body.playlistId && !body.name) {
    res.status(400).end();
    return;
  }

  let playlistName = body.name;
  let spotifyIds: string[];
  if (body.type === "top") {
    const { interval: intervalData, nb, minCount } = body;
    const items = await getBest(
      ItemType.track,
      user,
      intervalData.start,
      intervalData.end,
      nb,
      0,
      "desc",
      minCount,
    );
    spotifyIds = items.map((item) => item.track.id);
    if (!playlistName) {
      playlistName = `Top songs • ${intervalToDisplay(
        user.settings.dateFormat,
        intervalData.start,
        intervalData.end,
      )}`;
    }
  } else if (body.type === "affinity") {
    if (!playlistName) {
      playlistName = `Your Spotify Playlist • ${DateFormatter.toDayMonthYear(user.settings.dateFormat, new Date())}`;
    }
    const affinity = await getCollaborativeBestSongs(
      body.userIds,
      body.interval.start,
      body.interval.end,
      body.mode,
      body.nb,
    );
    spotifyIds = affinity.map((item) => item.track.id);
  } else if (body.type === "top-artist") {
    const [artist] = await getArtists([body.artistId]);
    if (!artist) {
      res.status(404).end();
      return;
    }
    const mostListened = await getMostListenedSongOfArtist(
      user,
      artist.id,
      body.nb,
    );
    spotifyIds = mostListened.map((item) => item.track.id);
    if (!playlistName) {
      playlistName = `My top of ${artist.name}`;
    }
  } else {
    if (!playlistName) {
      playlistName = `Your Spotify Playlist • ${DateFormatter.toDayMonthYear(user.settings.dateFormat, new Date())}`;
    }
    spotifyIds = uniq(body.songIds);
  }
  if (spotifyIds.length === 0) {
    // e.g. no song reaches the minimum play count in the period
    res.status(400).send({ code: "NO_TRACKS" });
    return;
  }
  if (body.playlistId) {
    await client.addToPlaylist(body.playlistId, spotifyIds);
  } else {
    await client.createPlaylist(playlistName, spotifyIds);
  }
  res.status(204).end();
});
