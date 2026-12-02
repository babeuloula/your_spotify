import { getWithDefault } from "../../tools/env";
import { InfosModel } from "../Models";
import { User } from "../schemas/user";
import {
  ItemType,
  getBest,
  getBestGenres,
  getLongestListeningSession,
} from "./stats";
import {
  basicMatch,
  creditedArtistsStages,
  getTrackSortType,
  lightAlbumLookupPipeline,
  lightTrackLookupPipeline,
} from "./statsTools";

const WRAPPED_TOP_SIZE = 5;

export function getUserTimezone(user: User) {
  return user.settings.timezone ?? getWithDefault("TIMEZONE", "Europe/Paris");
}

// Offset (in ms) between the wall clock time of `timezone` and UTC at `date`
function getTimezoneOffset(date: Date, timezone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

// January 1st, 00:00 of `year` in `timezone`
export function startOfYearInTimezone(year: number, timezone: string) {
  const utcGuess = Date.UTC(year, 0, 1);
  const offset = getTimezoneOffset(new Date(utcGuess), timezone);
  const result = utcGuess - offset;
  const correctedOffset = getTimezoneOffset(new Date(result), timezone);
  return new Date(utcGuess - correctedOffset);
}

export function getYearBounds(user: User, year: number) {
  const timezone = getUserTimezone(user);
  return {
    // basicMatch excludes its bounds
    start: new Date(startOfYearInTimezone(year, timezone).getTime() - 1),
    end: startOfYearInTimezone(year + 1, timezone),
  };
}

const sumPlays = { count: { $sum: 1 }, duration_ms: { $sum: "$durationMs" } };

const countDistinct = (field: string) => [
  { $group: { _id: field } },
  { $count: "count" },
];

const getYearOverview = async (
  user: User,
  start: Date,
  end: Date,
  timezone: string,
) => {
  const date = { date: "$played_at", timezone };
  const [result] = await InfosModel.aggregate([
    ...basicMatch(user._id, start, end),
    {
      $project: {
        id: 1,
        albumId: 1,
        primaryArtistId: 1,
        artistIds: 1,
        durationMs: 1,
        played_at: 1,
        month: { $month: date },
        hour: { $hour: date },
        weekday: { $dayOfWeek: date },
        day: { $dateToString: { ...date, format: "%Y-%m-%d" } },
      },
    },
    {
      $facet: {
        totals: [{ $group: { _id: null, ...sumPlays } }],
        tracks: countDistinct("$id"),
        artists: [
          ...creditedArtistsStages(user),
          ...countDistinct("$primaryArtistId"),
        ],
        albums: countDistinct("$albumId"),
        days: countDistinct("$day"),
        months: [
          { $group: { _id: "$month", ...sumPlays } },
          { $sort: { _id: 1 } },
        ],
        hours: [
          { $group: { _id: "$hour", ...sumPlays } },
          { $sort: { _id: 1 } },
        ],
        weekdays: [
          { $group: { _id: "$weekday", ...sumPlays } },
          { $sort: { _id: 1 } },
        ],
        first: [
          { $sort: { played_at: 1 } },
          { $limit: 1 },
          { $lookup: lightTrackLookupPipeline("id") },
          { $unwind: "$track" },
          { $lookup: lightAlbumLookupPipeline("albumId") },
          { $unwind: "$album" },
          {
            $lookup: {
              from: "artists",
              localField: "track.artists",
              foreignField: "id",
              as: "artists",
              pipeline: [{ $project: { _id: 1, id: 1, name: 1, images: 1 } }],
            },
          },
          {
            $project: { _id: 0, played_at: 1, track: 1, album: 1, artists: 1 },
          },
        ],
      },
    },
  ]);

  const distinct = (key: string) => result[key][0]?.count ?? 0;
  const bucket = (e: { _id: number; count: number; duration_ms: number }) => ({
    count: e.count,
    duration_ms: e.duration_ms,
  });

  return {
    summary: {
      count: result.totals[0]?.count ?? 0,
      duration_ms: result.totals[0]?.duration_ms ?? 0,
      tracks: distinct("tracks"),
      artists: distinct("artists"),
      albums: distinct("albums"),
      days: distinct("days"),
    },
    months: result.months.map((e: any) => ({ month: e._id, ...bucket(e) })),
    hours: result.hours.map((e: any) => ({ hour: e._id, ...bucket(e) })),
    // 1 = Sunday ... 7 = Saturday
    weekdays: result.weekdays.map((e: any) => ({
      weekday: e._id,
      ...bucket(e),
    })),
    firstTrack: result.first[0] ?? null,
  };
};

// Artists (by primary artist) whose very first play happened during the
// interval, with the most listened of them
const getDiscoveries = async (user: User, start: Date, end: Date) => {
  const inInterval = { $gt: ["$played_at", start] };
  const [result] = await InfosModel.aggregate([
    {
      $match: {
        owner: user._id,
        blacklistedBy: { $exists: 0 },
        played_at: { $lt: end },
      },
    },
    ...creditedArtistsStages(user),
    {
      $group: {
        _id: "$primaryArtistId",
        first: { $min: "$played_at" },
        count: { $sum: { $cond: [inInterval, 1, 0] } },
        duration_ms: { $sum: { $cond: [inInterval, "$durationMs", 0] } },
      },
    },
    { $match: { first: { $gt: start } } },
    {
      $facet: {
        total: [{ $count: "count" }],
        top: [
          { $sort: { [getTrackSortType(user)]: -1, _id: 1 } },
          { $limit: 1 },
          {
            $lookup: {
              from: "artists",
              localField: "_id",
              foreignField: "id",
              as: "artist",
            },
          },
          { $unwind: "$artist" },
          { $project: { _id: 0, artist: 1, count: 1, duration_ms: 1 } },
        ],
      },
    },
  ]);
  return { count: result.total[0]?.count ?? 0, top: result.top[0] ?? null };
};

export const getWrapped = async (user: User, year: number) => {
  const timezone = getUserTimezone(user);
  const { start, end } = getYearBounds(user, year);
  const nb = WRAPPED_TOP_SIZE;

  const [overview, discoveries, artists, tracks, albums, genres, sessions] =
    await Promise.all([
      getYearOverview(user, start, end, timezone),
      getDiscoveries(user, start, end),
      getBest(ItemType.artist, user, start, end, nb, 0),
      getBest(ItemType.track, user, start, end, nb, 0),
      getBest(ItemType.album, user, start, end, nb, 0),
      getBestGenres(user, start, end, nb, 0),
      getLongestListeningSession(user._id.toString(), start, end),
    ]);

  const longest = sessions[0];
  const sessionPlays = longest?.distanceToLast.distance ?? [];

  return {
    year,
    timezone,
    start,
    end,
    // Every artist is a discovery during the first year of history
    firstYear:
      !user.firstListenedAt || user.firstListenedAt.getTime() > start.getTime(),
    ...overview,
    discoveries,
    longestSession:
      sessionPlays.length > 0
        ? {
            sessionLength: longest.sessionLength as number,
            count: sessionPlays.length,
            start: sessionPlays[0].info.played_at as Date,
          }
        : null,
    topArtists: artists,
    topTracks: tracks,
    topAlbums: albums,
    topGenres: genres,
  };
};
