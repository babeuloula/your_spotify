import { AlbumModel, InfosModel, TrackModel, UserModel } from "../Models";
import { Infos } from "../schemas/info";
import { Track } from "../schemas/track";

export const getAdminUser = () => UserModel.findOne({ admin: true });

export const getInfosWithoutTracks = () =>
  InfosModel.aggregate<Infos>([
    {
      $lookup: {
        from: "tracks",
        as: "full_track",
        localField: "id",
        foreignField: "id",
      },
    },
    { $unwind: { path: "$full_track", preserveNullAndEmptyArrays: true } },
    { $match: { full_track: null } },
  ]);

export const getTracksWithoutAlbum = () =>
  TrackModel.aggregate<Track>([
    {
      $lookup: {
        from: "albums",
        as: "full_album",
        localField: "album",
        foreignField: "id",
      },
    },
    { $unwind: { path: "$full_album", preserveNullAndEmptyArrays: true } },
    { $match: { full_album: null } },
  ]);

// Ids of artists referenced by albums or tracks but missing from the artists
// collection (even when only one of several artists is missing)
const missingArtistIdsPipeline = [
  { $unwind: "$artists" },
  { $group: { _id: "$artists" } },
  {
    $lookup: {
      from: "artists",
      as: "full_artist",
      localField: "_id",
      foreignField: "id",
    },
  },
  { $match: { full_artist: { $size: 0 } } },
];

export const getMissingArtistIds = async () => {
  const [fromAlbums, fromTracks] = await Promise.all([
    AlbumModel.aggregate<{ _id: string }>(missingArtistIdsPipeline),
    TrackModel.aggregate<{ _id: string }>(missingArtistIdsPipeline),
  ]);
  return [...new Set([...fromAlbums, ...fromTracks].map((e) => e._id))];
};

// Ids of the listened releases (Infos.albumId) missing from the albums
// collection: the release can differ from the album of the canonical track,
// so getTracksWithoutAlbum does not cover it
export const getMissingInfoAlbumIds = async () => {
  const res = await InfosModel.aggregate<{ _id: string }>([
    { $group: { _id: "$albumId" } },
    {
      $lookup: {
        from: "albums",
        as: "full_album",
        localField: "_id",
        foreignField: "id",
      },
    },
    { $match: { full_album: { $size: 0 } } },
    { $project: { _id: 1 } },
  ]);
  return res.map((e) => e._id);
};
