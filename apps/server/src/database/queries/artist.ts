import { getWithDefault } from "../../tools/env";
import { searchNameFilter, sortBySearchRelevance } from "../../tools/search";
import { Timesplit } from "../../tools/types";
import { ArtistModel, InfosModel } from "../Models";
import { User } from "../schemas/user";
import {
  creditedArtistsStages,
  getGroupByDateProjection,
  getGroupingByTimeSplit,
  sortByTimeSplit,
} from "./statsTools";

export const getArtists = (artistIds: string[]) =>
  ArtistModel.find({ id: { $in: artistIds } });

export const searchArtist = async (str: string) =>
  sortBySearchRelevance(await ArtistModel.find(searchNameFilter(str)), str);

export interface StatsInterval {
  start: Date;
  end: Date;
}

const intervalMatch = (interval?: StatsInterval) =>
  interval ? { played_at: { $gt: interval.start, $lt: interval.end } } : {};

// The artist page counts every play the artist appears on (`artistIds`), not
// only the ones attributed to it (`primaryArtistId`), so that featured artists
// see their collaborations. Rankings among artists (top artists, rank, rank
// timeline) use the primary artist (a play counts for one artist only), or
// every artist of the track with the "count featured artists" setting.

// The plays are already matched on the artist: no need to check the track's
// artists again (its first artist may be "Various Artists", or differ on the
// canonical release of the track)
export const getArtistInfos = (artistId: string) => [
  {
    $addFields: {
      artistInfos: { trackId: "$id", artistId: { $literal: artistId } },
    },
  },
];

export const getFirstAndLastListened = async (user: User, artistId: string) => {
  // Non sense to compute blacklist here
  const res = await InfosModel.aggregate([
    { $match: { owner: user._id, artistIds: artistId } },
    ...getArtistInfos(artistId),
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
            localField: `${e}.artistInfos.trackId`,
            foreignField: "id",
            as: `${e}.track`,
          },
        },
        { $unwind: `$${e}.track` },
        {
          $lookup: {
            from: "albums",
            localField: `${e}.track.album`,
            foreignField: "id",
            as: `${e}.track.album`,
          },
        },
        // Keep the play when its album is missing from the database, the
        // artist page would otherwise say it was never listened to
        {
          $unwind: {
            path: `$${e}.track.album`,
            preserveNullAndEmptyArrays: true,
          },
        },
      ])
      .flat(1),
  ]);
  return res[0];
};

export const getMostListenedSongOfArtist = async (
  user: User,
  artistId: string,
  count: number,
  interval?: StatsInterval,
) => {
  const res = await InfosModel.aggregate([
    // Non sense to compute blacklist here
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    ...getArtistInfos(artistId),
    { $group: { _id: "$id", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: count },
    {
      $lookup: {
        from: "tracks",
        localField: "_id",
        foreignField: "id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    {
      $lookup: {
        from: "albums",
        localField: "track.album",
        foreignField: "id",
        as: "track.album",
      },
    },
    { $unwind: "$track.album" },
  ]);
  return res;
};

export const bestPeriodOfArtist = async (
  user: User,
  artistId: string,
  interval?: StatsInterval,
) => {
  // Non sense to compute blacklist here
  const res = await InfosModel.aggregate([
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    ...getArtistInfos(artistId),
    {
      $project: {
        ...getGroupByDateProjection(user.settings.timezone),
        artistInfos: 1,
      },
    },
    {
      $group: { _id: null, items: { $push: "$$CURRENT" }, total: { $sum: 1 } },
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: getGroupingByTimeSplit(Timesplit.month, "items"),
        artist: { $last: "$items" },
        count: { $sum: 1 },
        total: { $last: "$total" },
      },
    },
    { $sort: { count: -1 } },
    { $limit: 2 },
  ]);
  return res;
};

export const getTotalListeningOfArtist = async (
  user: User,
  artistId: string,
  interval?: StatsInterval,
) => {
  // Non sense to compute blacklist here
  const res = await InfosModel.aggregate([
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    ...getArtistInfos(artistId),
    {
      $group: {
        _id: 1,
        count: { $sum: 1 },
        // Plays where the artist is only featured
        featured: {
          $sum: { $cond: [{ $eq: ["$primaryArtistId", { $literal: artistId }] }, 0, 1] },
        },
        differents: { $addToSet: "$id" },
      },
    },
    { $unwind: "$differents" },
    {
      $group: {
        _id: "$_id",
        count: { $first: "$count" },
        featured: { $first: "$featured" },
        differents: { $sum: 1 },
      },
    },
  ]);
  return res[0];
};

export const getMostListenedAlbumOfArtist = async (
  user: User,
  artistId: string,
  interval?: StatsInterval,
) => {
  const res = await InfosModel.aggregate([
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    {
      $group: {
        _id: "$albumId",
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
    {
      $lookup: {
        from: "albums",
        localField: "_id",
        foreignField: "id",
        as: "album",
      },
    },
    { $unwind: "$album" },
    { $limit: 10 },
  ]);
  return res;
};

export const getDayRepartitionOfArtist = (
  user: User,
  artistId: string,
  interval?: StatsInterval,
) =>
  // Non sense to compute blacklist here
  InfosModel.aggregate([
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    { $addFields: getGroupByDateProjection(user.settings.timezone) },
    ...getArtistInfos(artistId),
    {
      $lookup: {
        from: "tracks",
        localField: "artistInfos.trackId",
        foreignField: "id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    {
      $group: {
        _id: "$hour",
        count: { $sum: 1 },
        duration: { $sum: "$track.duration_ms" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

/**
 * Plays of an artist per day of the week (ISO: 1 is Monday, 7 is Sunday), in
 * the user's timezone
 */
export const getWeekdayRepartitionOfArtist = (
  user: User,
  artistId: string,
  interval?: StatsInterval,
) =>
  InfosModel.aggregate<{ _id: number; count: number; duration: number }>([
    {
      $match: {
        owner: user._id,
        artistIds: artistId,
        ...intervalMatch(interval),
      },
    },
    {
      $group: {
        _id: {
          $isoDayOfWeek: {
            date: "$played_at",
            timezone:
              user.settings.timezone ??
              getWithDefault("TIMEZONE", "Europe/Paris"),
          },
        },
        count: { $sum: 1 },
        duration: { $sum: "$durationMs" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

/**
 * Rank of an artist among all the artists the user listened to, for each
 * time bucket. The rank uses the user's metric (play count or duration) and
 * is computed among the artists played in that bucket: rank 1 is the most
 * listened artist, ties share the same rank. Buckets where the artist was
 * not listened to are not returned.
 */
export const getRankTimelineOfArtist = (
  user: User,
  artistId: string,
  timeSplit: Timesplit,
  interval?: StatsInterval,
) => {
  const grouping = getGroupingByTimeSplit(timeSplit);
  const byDuration = user.settings.metricUsed === "duration";

  return InfosModel.aggregate<{
    _id: Record<string, number> | null;
    rank: number;
    artists: number;
    count: number;
    duration: number;
  }>([
    {
      $match: {
        owner: user._id,
        ...intervalMatch(interval),
        // Blacklisted artists are left out of the ranking, except the one
        // we are looking at
        $or: [
          { blacklistedBy: { $exists: false } },
          { primaryArtistId: artistId },
        ],
      },
    },
    ...creditedArtistsStages(user, artistId),
    {
      $project: {
        ...getGroupByDateProjection(user.settings.timezone),
        primaryArtistId: 1,
        durationMs: 1,
      },
    },
    {
      $group: {
        _id: { ...grouping, art: "$primaryArtistId" },
        count: { $sum: 1 },
        duration: { $sum: "$durationMs" },
      },
    },
    {
      $setWindowFields: {
        ...(grouping
          ? { partitionBy: getGroupingByTimeSplit(timeSplit, "_id") }
          : {}),
        sortBy: byDuration ? { duration: -1 } : { count: -1 },
        output: {
          rank: { $rank: {} },
          artists: { $count: {} },
        },
      },
    },
    { $match: { "_id.art": artistId } },
    {
      $project: {
        _id: grouping
          ? getGroupingByTimeSplit(timeSplit, "_id")
          : { $literal: null },
        rank: 1,
        artists: 1,
        count: 1,
        duration: 1,
      },
    },
    ...sortByTimeSplit(timeSplit, "_id"),
  ]);
};
