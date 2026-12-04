import mongoose from "mongoose";

import {
  addTrackIdsToUser,
  storeInUser,
  storeFirstListenedAtIfLess,
} from "../database";
import { TrackModel, AlbumModel, ArtistModel } from "../database/Models";
import { Album } from "../database/schemas/album";
import { Artist } from "../database/schemas/artist";
import { Infos } from "../database/schemas/info";
import { SpotifyTrack, Track } from "../database/schemas/track";
import { SpotifyAPI } from "../tools/apis/spotifyApi";
import { longWriteDbLock } from "../tools/lock";
import { logger } from "../tools/logger";
import { Metrics } from "../tools/metrics";
import { minOfArray, uniqBy } from "../tools/misc";
import { normalizeForSearch } from "../tools/search";
import { compact } from "../tools/utils";

interface TracksAlbumsArtistsResult {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  tracksBySpotifyId: Map<string, Track>;
}

interface TrackCanonicalizationResult {
  canonicalIdBySpotifyId: Map<string, string>;
  missingTrackIds: string[];
}

const spotifyTrackToStoredTrack = (track: SpotifyTrack): Track => {
  const isrc = track.external_ids?.isrc;
  return {
    ...track,
    album: track.album.id,
    artists: track.artists.map((e) => e.id),
    // Never store a null/undefined isrc: the unique sparse index only skips
    // documents where the field is absent
    ...(isrc ? { isrc } : {}),
  };
};

const getSpotifyTrackIsrcs = (spotifyTracks: SpotifyTrack[]) => [
  ...new Set(
    spotifyTracks
      .map((track) => track.external_ids?.isrc)
      .filter((isrc): isrc is string => Boolean(isrc)),
  ),
];

const getStoredTracksByIdOrIsrc = (ids: string[], isrcs: string[]) =>
  TrackModel.find({
    $or: [
      { id: { $in: ids } },
      ...(isrcs.length > 0
        ? [{ isrc: { $in: isrcs }, mergedInto: { $exists: false } }]
        : []),
    ],
  });

function canonicalizeSpotifyTracks(
  spotifyTracks: SpotifyTrack[],
  storedTracks: Track[],
): TrackCanonicalizationResult {
  const storedById = new Map(storedTracks.map((track) => [track.id, track]));
  const storedByIsrc = new Map(
    storedTracks
      .filter((track) => track.isrc && !track.mergedInto)
      .map((track) => [track.isrc!, track]),
  );
  const canonicalIdBySpotifyId = new Map<string, string>();
  const pendingCanonicalIdByIsrc = new Map<string, string>();
  const missingTrackIds: string[] = [];

  for (const spotifyTrack of spotifyTracks) {
    const isrc = spotifyTrack.external_ids?.isrc;
    const storedByMatchingIsrc = isrc ? storedByIsrc.get(isrc) : undefined;
    if (storedByMatchingIsrc) {
      canonicalIdBySpotifyId.set(spotifyTrack.id, storedByMatchingIsrc.id);
      continue;
    }

    const storedByMatchingId = storedById.get(spotifyTrack.id);
    if (storedByMatchingId) {
      const canonicalId = storedByMatchingId.mergedInto ?? storedByMatchingId.id;
      canonicalIdBySpotifyId.set(spotifyTrack.id, canonicalId);
      if (isrc && !pendingCanonicalIdByIsrc.has(isrc)) {
        pendingCanonicalIdByIsrc.set(isrc, canonicalId);
      }
      continue;
    }

    const pendingCanonicalId = isrc
      ? pendingCanonicalIdByIsrc.get(isrc)
      : undefined;
    if (pendingCanonicalId) {
      canonicalIdBySpotifyId.set(spotifyTrack.id, pendingCanonicalId);
      continue;
    }

    canonicalIdBySpotifyId.set(spotifyTrack.id, spotifyTrack.id);
    missingTrackIds.push(spotifyTrack.id);
    if (isrc) {
      pendingCanonicalIdByIsrc.set(isrc, spotifyTrack.id);
    }
  }

  return { canonicalIdBySpotifyId, missingTrackIds };
}

const findMergedIntoTracks = async (storedTracks: Track[]) => {
  const mergedIntoIds = [
    ...new Set(
      storedTracks
        .map((track) => track.mergedInto)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  return mergedIntoIds.length > 0
    ? TrackModel.find({ id: { $in: mergedIntoIds } })
    : [];
};

async function updateExistingTrackIsrcs(
  spotifyTracks: SpotifyTrack[],
  storedTracks: Track[],
  canonicalIdBySpotifyId: Map<string, string>,
) {
  const storedById = new Map(storedTracks.map((track) => [track.id, track]));
  const updates = spotifyTracks.flatMap((track) => {
    const isrc = track.external_ids?.isrc;
    const storedTrack = storedById.get(track.id);
    if (
      !isrc ||
      !storedTrack ||
      storedTrack.mergedInto ||
      storedTrack.isrc === isrc ||
      canonicalIdBySpotifyId.get(track.id) !== track.id
    ) {
      return [];
    }
    return [
      {
        updateOne: {
          filter: { id: track.id },
          update: { $set: { isrc } },
        },
      },
    ];
  });

  if (updates.length === 0) {
    return;
  }

  try {
    await TrackModel.bulkWrite(updates, { ordered: false });
  } catch (error) {
    logger.warn("Could not update ISRCs on existing tracks", error);
  }
}

function mapSpotifyIdsToCanonicalTracks(
  spotifyTracks: SpotifyTrack[],
  canonicalIdBySpotifyId: Map<string, string>,
  tracks: Track[],
) {
  const tracksById = new Map(tracks.map((track) => [track.id, track]));

  return new Map(
    spotifyTracks.flatMap((track) => {
      const canonicalId = canonicalIdBySpotifyId.get(track.id);
      const storedTrack = canonicalId ? tracksById.get(canonicalId) : null;
      return storedTrack ? [[track.id, storedTrack] as const] : [];
    }),
  );
}

const toStoredTracks = (userId: string, spotifyTracks: SpotifyTrack[]) => {
  const tracks = spotifyTracks.map<Track>((track) => {
    logger.info(
      `Storing non existing track ${track.name} by ${track.artists[0]?.name}`,
    );
    return spotifyTrackToStoredTrack(track);
  });
  Metrics.ingestedTracksTotal.inc({ user: userId }, tracks.length);

  return tracks;
};

export const getTracks = async (userId: string, ids: string[]) => {
  const client = new SpotifyAPI(userId);
  return toStoredTracks(userId, compact(await client.getTracks(ids)));
};

export const getAlbums = async (userId: string, ids: string[]) => {
  const client = new SpotifyAPI(userId);
  const spotifyAlbums = compact(await client.getAlbums(ids));

  const albums: Album[] = spotifyAlbums.map((alb) => {
    logger.info(
      `Storing non existing album ${alb.name} by ${alb.artists[0]?.name}`,
    );

    return { ...alb, artists: alb.artists.map((art) => art.id) };
  });
  Metrics.ingestedAlbumsTotal.inc({ user: userId }, albums.length);

  return albums;
};

export const getArtists = async (userId: string, ids: string[]) => {
  const client = new SpotifyAPI(userId);
  const spotifyArtists = compact(await client.getArtists(ids));

  for (const spotifyArtist of spotifyArtists) {
    logger.info(`Storing non existing artist ${spotifyArtist.name}`);
  }

  Metrics.ingestedArtistsTotal.inc({ user: userId }, spotifyArtists.length);

  return spotifyArtists;
};

const getTracksAndRelatedAlbumArtists = async (
  userId: string,
  ids: string[],
  fullTracks?: SpotifyTrack[],
) => {
  const fullTracksById = new Map(fullTracks?.map((t) => [t.id, t]));
  const tracks = fullTracks
    ? toStoredTracks(
        userId,
        compact([...new Set(ids)].map((id) => fullTracksById.get(id))),
      )
    : await getTracks(userId, ids);

  return {
    tracks,
    artists: [...new Set(tracks.flatMap((e) => e.artists)).values()],
    albums: [...new Set(tracks.map((e) => e.album)).values()],
  };
};

const getSourceAlbumArtistIds = (spotifyTracks: SpotifyTrack[]) => ({
  artists: [
    ...new Set(
      spotifyTracks
        .flatMap((track) => track.artists.map((artist) => artist.id))
        .filter(Boolean),
    ),
  ],
  albums: [
    ...new Set(spotifyTracks.map((track) => track.album.id).filter(Boolean)),
  ],
});

/**
 * @param spotifyTracksAreFull the given tracks are full track objects, as
 * returned by GET /tracks/{id} or a search: store them as is instead of
 * fetching each of them again, which only spends the Spotify rate limit.
 */
export const getTracksAlbumsArtists = async (
  userId: string,
  spotifyTracks: SpotifyTrack[],
  spotifyTracksAreFull = false,
): Promise<TracksAlbumsArtistsResult> => {
  if (spotifyTracks.length === 0) {
    return {
      tracks: [],
      albums: [],
      artists: [],
      tracksBySpotifyId: new Map<string, Track>(),
    };
  }

  const ids = spotifyTracks.map((track) => track.id);
  const isrcs = getSpotifyTrackIsrcs(spotifyTracks);
  const storedTracks: Track[] = await getStoredTracksByIdOrIsrc(ids, isrcs);
  const { canonicalIdBySpotifyId, missingTrackIds } =
    canonicalizeSpotifyTracks(spotifyTracks, storedTracks);
  const mergedIntoTracks: Track[] = await findMergedIntoTracks(storedTracks);

  await updateExistingTrackIsrcs(
    spotifyTracks,
    storedTracks,
    canonicalIdBySpotifyId,
  );

  const {
    tracks,
    artists: relatedArtists,
    albums: relatedAlbums,
  } =
    missingTrackIds.length > 0
      ? await getTracksAndRelatedAlbumArtists(
          userId,
          missingTrackIds,
          spotifyTracksAreFull ? spotifyTracks : undefined,
        )
      : { tracks: [], artists: [], albums: [] };
  if (missingTrackIds.length === 0) {
    logger.info("No missing tracks, passing...");
  }
  const sourceRelated = getSourceAlbumArtistIds(spotifyTracks);
  const allRelatedAlbums = [
    ...new Set([...relatedAlbums, ...sourceRelated.albums]),
  ];
  const allRelatedArtists = [
    ...new Set([...relatedArtists, ...sourceRelated.artists]),
  ];

  const storedAlbums: Album[] = await AlbumModel.find({
    id: { $in: allRelatedAlbums },
  });
  const missingAlbumIds = allRelatedAlbums.filter(
    (alb) =>
      !storedAlbums.find((salb) => salb.id.toString() === alb.toString()),
  );

  const storedArtists: Artist[] = await ArtistModel.find({
    id: { $in: allRelatedArtists },
  });
  const missingArtistIds = allRelatedArtists.filter(
    (alb) =>
      !storedArtists.find((salb) => salb.id.toString() === alb.toString()),
  );

  const albums =
    missingAlbumIds.length > 0 ? await getAlbums(userId, missingAlbumIds) : [];
  const artists =
    missingArtistIds.length > 0
      ? await getArtists(userId, missingArtistIds)
      : [];

  return {
    tracks,
    albums,
    artists,
    tracksBySpotifyId: mapSpotifyIdsToCanonicalTracks(
      spotifyTracks,
      canonicalIdBySpotifyId,
      [...storedTracks, ...mergedIntoTracks, ...tracks],
    ),
  };
};

export async function storeTrackAlbumArtist({
  tracks,
  albums,
  artists,
}: {
  tracks?: Track[];
  albums?: Album[];
  artists?: Artist[];
}) {
  if (tracks) {
    const uniqueTracks = uniqBy(tracks, (item) => item.id);
    if (uniqueTracks.length > 0) {
      await TrackModel.bulkWrite(
        uniqueTracks.map((track) => ({
          updateOne: {
            filter: { id: track.id },
            update: {
              $set: { ...track, searchName: normalizeForSearch(track.name) },
            },
            upsert: true,
          },
        })),
      );
    }
  }
  // Albums and artists are upserted like tracks: an import and the sync loop
  // run side by side and can both decide to store the same new item, a plain
  // insert then fails the whole batch with a duplicate key error (E11000).
  if (albums) {
    const uniqueAlbums = uniqBy(albums, (item) => item.id);
    if (uniqueAlbums.length > 0) {
      await AlbumModel.bulkWrite(
        uniqueAlbums.map((album) => ({
          updateOne: {
            filter: { id: album.id },
            update: {
              $set: { ...album, searchName: normalizeForSearch(album.name) },
            },
            upsert: true,
          },
        })),
      );
    }
  }
  if (artists) {
    const uniqueArtists = uniqBy(artists, (item) => item.id);
    if (uniqueArtists.length > 0) {
      await ArtistModel.bulkWrite(
        uniqueArtists.map((artist) => ({
          updateOne: {
            filter: { id: artist.id },
            update: {
              $set: { ...artist, searchName: normalizeForSearch(artist.name) },
            },
            upsert: true,
          },
        })),
      );
    }
  }
}

export async function storeIterationOfLoop(
  userId: string,
  iterationTimestamp: number,
  tracks: Track[],
  albums: Album[],
  artists: Artist[],
  infos: Omit<Infos, "owner">[],
) {
  await longWriteDbLock.lock();

  try {
    await storeTrackAlbumArtist({
      tracks,
      albums,
      artists,
    });

    await addTrackIdsToUser(userId, infos);

    await storeInUser("_id", new mongoose.Types.ObjectId(userId), {
      lastTimestamp: iterationTimestamp,
    });

    const min = minOfArray(infos, (item) => item.played_at.getTime());

    if (min) {
      const minInfo = infos[min.minIndex]?.played_at;
      if (minInfo) {
        await storeFirstListenedAtIfLess(userId, minInfo);
      }
    }
  } finally {
    longWriteDbLock.unlock();
  }
}

/**
 * A track already stored in the database, shaped like the Spotify object an
 * import would have fetched: lets the import skip `GET /tracks/{id}` (and the
 * Spotify rate limit) for tracks it already knows. The album only carries its
 * id and the artists their id and name, which is all the import reads.
 */
export async function getStoredTrackAsSpotifyTrack(
  id: string,
): Promise<SpotifyTrack | undefined> {
  const stored = await TrackModel.findOne({ id }).lean();
  if (!stored) {
    return undefined;
  }
  const storedArtists = await ArtistModel.find(
    { id: { $in: stored.artists } },
    { id: 1, name: 1 },
  ).lean();
  const nameById = new Map(storedArtists.map((a) => [a.id, a.name]));
  return {
    disc_number: stored.disc_number,
    duration_ms: stored.duration_ms,
    explicit: stored.explicit,
    external_urls: stored.external_urls,
    href: stored.href,
    id: stored.id,
    is_local: stored.is_local,
    name: stored.name,
    preview_url: stored.preview_url,
    track_number: stored.track_number,
    type: stored.type,
    uri: stored.uri,
    album: { id: stored.album } as SpotifyTrack["album"],
    artists: stored.artists.map(
      (artistId) =>
        ({
          id: artistId,
          name: nameById.get(artistId) ?? "",
        }) as SpotifyTrack["artists"][number],
    ),
    ...(stored.isrc ? { external_ids: { isrc: stored.isrc } } : {}),
  };
}
