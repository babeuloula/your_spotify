import { Types } from "mongoose";

import { AlbumModel, ArtistModel, InfosModel, TrackModel } from "../Models";

export interface LastfmExportItem {
  played_at: Date;
  durationMs?: number;
  track?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
}

interface ExportedInfo {
  played_at: Date;
  id: string;
  albumId: string;
  primaryArtistId: string;
  durationMs?: number;
}

export const EXPORT_BATCH_SIZE = 1000;
const BATCH_SIZE = EXPORT_BATCH_SIZE;
// Names are cached during an export, the cache is reset past this size so
// that the memory used stays bounded whatever the size of the library
const MAX_CACHE_SIZE = 50_000;

export class NameCache<T> {
  private cache = new Map<string, T | null>();

  constructor(private fetch: (ids: string[]) => Promise<[string, T][]>) {}

  async load(ids: string[]) {
    const unique = [...new Set(ids)];
    let missing = unique.filter((id) => !this.cache.has(id));
    if (missing.length === 0) {
      return;
    }
    if (this.cache.size + missing.length > MAX_CACHE_SIZE) {
      this.cache.clear();
      missing = unique;
    }
    missing.forEach((id) => this.cache.set(id, null));
    const found = await this.fetch(missing);
    found.forEach(([id, value]) => this.cache.set(id, value));
  }

  get(id: string | undefined) {
    return id === undefined ? undefined : (this.cache.get(id) ?? undefined);
  }
}

// Plays of a user, oldest first, with the names needed by a Last.fm scrobble.
// Plays are read with a cursor and names are resolved by batches, so that a
// large history is never loaded at once. Resolving names with $lookup stages
// is several times slower.
export async function* getLastfmExport(
  userId: string,
  interval?: { start?: Date; end?: Date },
): AsyncGenerator<LastfmExportItem> {
  const playedAt: Record<string, Date> = {};
  if (interval?.start) {
    playedAt.$gte = interval.start;
  }
  if (interval?.end) {
    playedAt.$lte = interval.end;
  }

  const tracks = new NameCache<{ name: string; duration_ms?: number }>(
    async (ids) =>
      (
        await TrackModel.find(
          { id: { $in: ids } },
          { _id: 0, id: 1, name: 1, duration_ms: 1 },
        ).lean()
      ).map((t) => [t.id, { name: t.name, duration_ms: t.duration_ms }]),
  );
  const albums = new NameCache<{ name: string; artistId?: string }>(
    async (ids) =>
      (
        await AlbumModel.find(
          { id: { $in: ids } },
          { _id: 0, id: 1, name: 1, artists: { $slice: 1 } },
        ).lean()
      ).map((a) => [a.id, { name: a.name, artistId: a.artists?.[0] }]),
  );
  const artists = new NameCache<string>(async (ids) =>
    (
      await ArtistModel.find(
        { id: { $in: ids } },
        { _id: 0, id: 1, name: 1 },
      ).lean()
    ).map((a) => [a.id, a.name]),
  );

  const cursor = InfosModel.find(
    {
      owner: new Types.ObjectId(userId),
      ...(Object.keys(playedAt).length > 0 ? { played_at: playedAt } : {}),
    },
    {
      _id: 0,
      played_at: 1,
      id: 1,
      albumId: 1,
      primaryArtistId: 1,
      durationMs: 1,
    },
  )
    .sort({ played_at: 1 })
    .lean<ExportedInfo[]>()
    .cursor({ batchSize: BATCH_SIZE });

  const resolve = async function* (batch: ExportedInfo[]) {
    await tracks.load(batch.map((i) => i.id));
    await albums.load(batch.map((i) => i.albumId));
    await artists.load(
      batch.flatMap((i) => {
        const albumArtist = albums.get(i.albumId)?.artistId;
        return albumArtist
          ? [i.primaryArtistId, albumArtist]
          : [i.primaryArtistId];
      }),
    );
    for (const info of batch) {
      const track = tracks.get(info.id);
      const album = albums.get(info.albumId);
      yield {
        played_at: info.played_at,
        durationMs: info.durationMs || track?.duration_ms,
        track: track?.name,
        artist: artists.get(info.primaryArtistId),
        album: album?.name,
        albumArtist: artists.get(album?.artistId),
      };
    }
  };

  try {
    let batch: ExportedInfo[] = [];
    for await (const info of cursor) {
      batch.push(info);
      if (batch.length >= BATCH_SIZE) {
        yield* resolve(batch);
        batch = [];
      }
    }
    yield* resolve(batch);
  } finally {
    await cursor.close();
  }
}
