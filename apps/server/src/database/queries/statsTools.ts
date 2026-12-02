import { PipelineStage, Types } from "mongoose";

import { getWithDefault } from "../../tools/env";
import { Timesplit } from "../../tools/types";
import { User } from "../schemas/user";

export const basicMatch = (
  userId: string | Types.ObjectId,
  start: Date,
  end: Date,
) => [
  {
    $match: {
      owner:
        userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId),
      blacklistedBy: { $exists: 0 },
      played_at: { $gt: start, $lt: end },
    },
  },
];

export const basicMatchUsers = (
  userIds: string[] | Types.ObjectId[],
  start: Date,
  end: Date,
) => ({
  owner: {
    $in:
      userIds[0] instanceof Types.ObjectId
        ? userIds
        : userIds.map((id) => new Types.ObjectId(id)),
  },
  blacklistedBy: { $exists: 0 },
  played_at: { $gt: start, $lt: end },
});

export const getGroupingByTimeSplit = (timeSplit: Timesplit, prefix = "") => {
  if (prefix !== "") prefix = `${prefix}.`;
  if (timeSplit === Timesplit.all) return null;
  if (timeSplit === Timesplit.year) return { year: `$${prefix}year` };
  if (timeSplit === Timesplit.week) {
    return { year: `$${prefix}year`, week: `$${prefix}week` };
  }
  if (timeSplit === Timesplit.month) {
    return { year: `$${prefix}year`, month: `$${prefix}month` };
  }
  if (timeSplit === Timesplit.day) {
    return {
      year: `$${prefix}year`,
      month: `$${prefix}month`,
      day: `$${prefix}day`,
    };
  }
  if (timeSplit === Timesplit.hour) {
    return {
      year: `$${prefix}year`,
      month: `$${prefix}month`,
      day: `$${prefix}day`,
      hour: `$${prefix}hour`,
    };
  }
  return {};
};

export const sortByTimeSplit = (
  timeSplit: Timesplit,
  prefix = "",
): PipelineStage[] => {
  if (prefix !== "") prefix = `${prefix}.`;
  if (timeSplit === Timesplit.all) return [];
  if (timeSplit === Timesplit.year) {
    return [{ $sort: { [`${prefix}year`]: 1 } }];
  }
  if (timeSplit === Timesplit.week) {
    return [{ $sort: { [`${prefix}year`]: 1, [`${prefix}week`]: 1 } }];
  }
  if (timeSplit === Timesplit.month) {
    return [{ $sort: { [`${prefix}year`]: 1, [`${prefix}month`]: 1 } }];
  }
  if (timeSplit === Timesplit.day) {
    return [
      {
        $sort: {
          [`${prefix}year`]: 1,
          [`${prefix}month`]: 1,
          [`${prefix}day`]: 1,
        },
      },
    ];
  }
  if (timeSplit === Timesplit.hour) {
    return [
      {
        $sort: {
          [`${prefix}year`]: 1,
          [`${prefix}month`]: 1,
          [`${prefix}day`]: 1,
          [`${prefix}hour`]: 1,
        },
      },
    ];
  }
  return [];
};

export const getGroupByDateProjection = (userTimezone: string | undefined) => ({
  year: {
    $year: {
      date: "$played_at",
      timezone: userTimezone ?? getWithDefault("TIMEZONE", "Europe/Paris"),
    },
  },
  month: {
    $month: {
      date: "$played_at",
      timezone: userTimezone ?? getWithDefault("TIMEZONE", "Europe/Paris"),
    },
  },
  day: {
    $dayOfMonth: {
      date: "$played_at",
      timezone: userTimezone ?? getWithDefault("TIMEZONE", "Europe/Paris"),
    },
  },
  week: {
    $week: {
      date: "$played_at",
      timezone: userTimezone ?? getWithDefault("TIMEZONE", "Europe/Paris"),
    },
  },
  hour: {
    $hour: {
      date: "$played_at",
      timezone: userTimezone ?? getWithDefault("TIMEZONE", "Europe/Paris"),
    },
  },
});

export const getTrackSumType = (user: User, idField = "$track.duration_ms") => {
  if (user.settings.metricUsed === "number") {
    return 1;
  }
  if (user.settings.metricUsed === "duration") {
    return idField;
  }
  return 1;
};

export function getTrackSortType(user: User) {
  if (user.settings.metricUsed === "number") {
    return "count";
  }
  if (user.settings.metricUsed === "duration") {
    return "duration_ms";
  }
  return "duration_ms";
}

export const lightTrackLookupPipeline = (idField = "id") => ({
  let: { id: `$${idField}` },
  pipeline: [
    { $match: { $expr: { $eq: ["$id", "$$id"] } } },
    {
      $project: {
        _id: 1,
        id: 1,
        name: 1,
        artists: 1,
        album: 1,
        images: 1,
        duration_ms: 1,
      },
    },
  ],
  from: "tracks",
  as: "track",
});

export const lightAlbumLookupPipeline = (idField = "track.album") => ({
  let: { id: `$${idField}` },
  pipeline: [
    { $match: { $expr: { $eq: ["$id", "$$id"] } } },
    { $project: { _id: 1, id: 1, name: 1, artists: 1, images: 1 } },
  ],
  from: "albums",
  as: "album",
});

export const lightArtistLookupPipeline = (
  idField = "track.artists",
  isFieldArray = true,
) => ({
  let: { id: isFieldArray ? { $first: `$${idField}` } : `$${idField}` },
  pipeline: [
    { $match: { $expr: { $eq: ["$id", "$$id"] } } },
    { $project: { _id: 1, id: 1, name: 1, images: 1, genres: 1 } },
  ],
  from: "artists",
  as: "artist",
});

// With the "count featured artists" setting, a play is credited to every
// artist of its track instead of its primary artist only: the play is
// duplicated once per artist and `primaryArtistId` is replaced by each
// credited artist, so that the following stages work unchanged. Must be
// placed right after the initial $match (before a $project dropping
// `artistIds`). Plays are blacklisted by primary artist only, so blacklisted
// artists credited as featured are dropped here (except `keepArtistId`).
export const creditedArtistsStages = (
  user: User,
  keepArtistId?: string,
): PipelineStage.FacetPipelineStage[] => {
  if (!user.settings.countFeaturedArtists) {
    return [];
  }
  const blacklisted = (user.settings.blacklistedArtists ?? []).filter(
    (id) => id !== keepArtistId,
  );
  return [
    // Deduplicated in case Spotify lists an artist twice
    { $set: { artistIds: { $setUnion: [{ $ifNull: ["$artistIds", []] }] } } },
    // Old plays without artistIds keep their primary artist
    { $unwind: { path: "$artistIds", preserveNullAndEmptyArrays: true } },
    {
      $set: {
        primaryArtistId: { $ifNull: ["$artistIds", "$primaryArtistId"] },
      },
    },
    ...(blacklisted.length > 0
      ? [{ $match: { primaryArtistId: { $nin: blacklisted } } }]
      : []),
  ];
};
