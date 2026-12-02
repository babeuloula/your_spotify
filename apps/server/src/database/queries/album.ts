import type { SpotifyAlbumTrack } from "../../tools/apis/spotifyApi";
import { searchNameFilter, sortBySearchRelevance } from "../../tools/search";
import { AlbumModel, InfosModel, TrackModel } from "../Models";
import { User } from "../schemas/user";

export const getAlbums = (albumsId: string[]) =>
  AlbumModel.find({ id: { $in: albumsId } });

export const searchAlbum = async (str: string) =>
  sortBySearchRelevance(
    await AlbumModel.find(searchNameFilter(str)).populate("full_artists"),
    str,
  );

export const getFirstAndLastListenedAlbum = async (
  user: User,
  albumId: string,
) => {
  const res = await InfosModel.aggregate([
    { $match: { owner: user._id, albumId: albumId } },
    { $sort: { played_at: 1 } },
    {
      $group: {
        _id: null,
        first: { $first: "$$ROOT" },
        last: { $last: "$$ROOT" },
      },
    },
    ...["first", "last"]
      .map((e) => [
        {
          $lookup: {
            from: "tracks",
            localField: `${e}.id`,
            foreignField: "id",
            as: `${e}.track`,
          },
        },
        { $unwind: `$${e}.track` },
      ])
      .flat(1),
  ]);
  return res[0];
};

export const getAlbumSongs = async (user: User, albumId: string) => {
  const res = await InfosModel.aggregate([
    { $match: { owner: user._id, albumId: albumId } },
    { $group: { _id: "$id", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    {
      $lookup: {
        from: "tracks",
        localField: "_id",
        foreignField: "id",
        as: "track",
      },
    },
    { $unwind: "$track" },
  ]);
  return res;
};

const normalizeTrackName = (name: string) =>
  name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

// Tracklist of an album (from Spotify) with the number of times the user
// played each track of it.
//
// Plays are counted with `albumId` (the release that was actually listened
// to), like the rest of the album page: listening to the same recording on a
// compilation or another edition does not count for this album. Plays are
// grouped by `id`, the canonical track (tracks are merged by ISRC), which may
// belong to another release than this one. It is matched back to the album
// tracks through the stored tracks (same id, or `mergedInto`), then by name,
// since the tracklist endpoint does not return ISRCs. Plays that still cannot
// be matched are returned apart in `others`, so no play is lost.
export const getAlbumTracklistWithCounts = async (
  user: User,
  albumId: string,
  tracklist: SpotifyAlbumTrack[],
) => {
  const counts = await InfosModel.aggregate<{ _id: string; count: number }>([
    { $match: { owner: user._id, albumId } },
    { $group: { _id: "$id", count: { $sum: 1 } } },
  ]);
  const remaining = new Map(counts.map(({ _id, count }) => [_id, count]));
  const tracklistIds = tracklist.map((track) => track.id);
  const storedTracks = await TrackModel.find(
    { id: { $in: [...tracklistIds, ...remaining.keys()] } },
    "id name mergedInto",
  ).lean();
  const storedById = new Map(storedTracks.map((track) => [track.id, track]));

  const tracks = tracklist.map((track) => {
    const stored = storedById.get(track.id);
    const canonicalId = stored?.mergedInto ?? track.id;
    const count = remaining.get(canonicalId);
    if (count === undefined) {
      return { ...track, trackId: null as string | null, count: 0 };
    }
    remaining.delete(canonicalId);
    return { ...track, trackId: canonicalId, count };
  });

  for (const [canonicalId, count] of [...remaining]) {
    const name = storedById.get(canonicalId)?.name;
    if (!name) {
      continue;
    }
    const normalized = normalizeTrackName(name);
    const track = tracks.find(
      (t) => t.trackId === null && normalizeTrackName(t.name) === normalized,
    );
    if (track) {
      track.trackId = canonicalId;
      track.count = count;
      remaining.delete(canonicalId);
    }
  }

  const others = [...remaining]
    .map(([canonicalId, count]) => ({
      trackId: canonicalId,
      name: storedById.get(canonicalId)?.name ?? canonicalId,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    tracks: tracks.map((track) => ({
      id: track.id,
      name: track.name,
      disc_number: track.disc_number,
      track_number: track.track_number,
      duration_ms: track.duration_ms,
      artists: track.artists.map(({ id, name }) => ({ id, name })),
      trackId: track.trackId,
      count: track.count,
    })),
    others,
  };
};
