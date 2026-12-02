import { Types } from "mongoose";

import { InfosModel, PlaylistModel, UserModel } from "../Models";
import { Playlist } from "../schemas/playlist";
import { User } from "../schemas/user";
import { basicMatch, getTrackSortType } from "./statsTools";

// Playlist names change: cached playlists are fetched again after a while
const PLAYLIST_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

export const getPlaylistIdsToFetch = async (ids: string[]) => {
  if (ids.length === 0) {
    return [];
  }
  const fresh = await PlaylistModel.find(
    {
      id: { $in: ids },
      fetchedAt: { $gt: new Date(Date.now() - PLAYLIST_REFRESH_MS) },
    },
    { id: 1 },
  ).lean();
  const freshIds = new Set(fresh.map((playlist) => playlist.id));
  return ids.filter((id) => !freshIds.has(id));
};

export const storePlaylist = (playlist: Playlist) =>
  PlaylistModel.updateOne(
    { id: playlist.id },
    playlist.unavailable
      ? // Keep the name fetched before, if any (the playlist may have been
        // made private since)
        { $set: { unavailable: true, fetchedAt: playlist.fetchedAt } }
      : {
          $set: { ...playlist },
          $unset: { unavailable: 1 },
        },
    { upsert: true },
  );

export const blacklistPlaylist = (userId: string, playlistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $addToSet: { "settings.blacklistedPlaylists": playlistId },
  });

export const unblacklistPlaylist = (userId: string, playlistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $pull: { "settings.blacklistedPlaylists": playlistId },
  });

export const blacklistByPlaylist = (userId: string, playlistId: string) =>
  InfosModel.updateMany(
    { owner: new Types.ObjectId(userId), playlistId },
    { $addToSet: { blacklistedBy: "playlist" } },
  );

export const unblacklistByPlaylist = async (
  userId: string,
  playlistId: string,
) => {
  const owner = new Types.ObjectId(userId);
  await InfosModel.updateMany(
    { owner, playlistId, blacklistedBy: "playlist" },
    { $pull: { blacklistedBy: "playlist" } },
  );
  await InfosModel.updateMany(
    { owner, playlistId, blacklistedBy: { $size: 0 } },
    { $unset: { blacklistedBy: 1 } },
  );
};

const playlistLookup = {
  $lookup: {
    from: "playlists",
    localField: "_id",
    foreignField: "id",
    as: "playlist",
    pipeline: [{ $project: { _id: 0, id: 1, name: 1, images: 1 } }],
  },
};

// The playlist itself is missing until it has been fetched from Spotify
const playlistProjection = {
  _id: 0,
  playlistId: "$_id",
  playlist: { $first: "$playlist" },
  count: 1,
};

export const getBestPlaylists = (
  user: User,
  start: Date,
  end: Date,
  nb: number,
  offset: number,
) => {
  const sortField = getTrackSortType(user);

  return InfosModel.aggregate([
    ...basicMatch(user._id, start, end),
    {
      $facet: {
        infos: [
          { $match: { playlistId: { $exists: true } } },
          {
            $group: {
              _id: "$playlistId",
              duration_ms: { $sum: "$durationMs" },
              count: { $sum: 1 },
            },
          },
          { $sort: { [sortField]: -1, _id: 1 } },
          { $skip: offset },
          { $limit: nb },
          playlistLookup,
          { $project: { ...playlistProjection, duration_ms: 1 } },
        ],
        // Percentages are relative to every play of the period, including
        // the ones not played from a playlist
        computations: [
          {
            $group: {
              _id: null,
              total_duration_ms: { $sum: "$durationMs" },
              total_count: { $sum: 1 },
            },
          },
        ],
      },
    },
    { $unwind: "$infos" },
    { $unwind: "$computations" },
    {
      $replaceRoot: {
        newRoot: {
          $mergeObjects: [
            "$infos",
            {
              total_count: "$computations.total_count",
              total_duration_ms: "$computations.total_duration_ms",
            },
          ],
        },
      },
    },
  ]);
};

// Every playlist the user listened from, blacklisted ones included, so they
// can be picked in the settings
export const getListenedPlaylists = (userId: string) =>
  InfosModel.aggregate([
    {
      $match: {
        owner: new Types.ObjectId(userId),
        playlistId: { $exists: true },
      },
    },
    { $group: { _id: "$playlistId", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    playlistLookup,
    { $project: playlistProjection },
  ]);
