import { Types } from "mongoose";

import { NoResult } from "../../tools/errors/Database";
import { compact } from "../../tools/utils";
import {
  AlbumModel,
  ArtistModel,
  InfosModel,
  TrackModel,
  UserModel,
} from "../Models";
import { Infos } from "../schemas/info";
import { LikedSongsSync, User } from "../schemas/user";
import { EXPORT_BATCH_SIZE, NameCache } from "./lastfm";
import { basicMatchUsers } from "./statsTools";

export const getUserFromField = async <F extends keyof User>(
  field: F,
  value: User[F],
  includeTokens: boolean,
  crash = true,
) => {
  const user = UserModel.findOne(
    { [field]: value },
    includeTokens ? "-tracks" : "-tracks -accessToken -refreshToken",
  );

  if (!user && crash) {
    throw new NoResult();
  }
  return user;
};

export const getAllUsers = (includeTokens: boolean) =>
  UserModel.find(
    {},
    includeTokens ? "-tracks" : "-tracks -accessToken -refreshToken",
  );

export const createUser = (
  username: string,
  spotifyId: string,
  admin: boolean,
) =>
  UserModel.create({
    username,
    admin,
    spotifyId,
    accessToken: "",
    refreshToken: "",
    expiresIn: 0,
    // Set last timestamp to yesterday so that we already have a pull of tracks
    lastTimestamp: Date.now() - 1000 * 60 * 60 * 24,
    settings: {
      historyLine: false,
      preferredStatsPeriod: "month",
      nbElements: 10,
      metricUsed: "number",
      dateFormat: "default",
      language: "default",
    },
  });

export const storeInUser = <F extends keyof User>(
  field: F,
  value: User[F],
  infos: Partial<User>,
) =>
  UserModel.findOneAndUpdate({ [field]: value }, infos, {
    returnDocument: "after",
  });

export const storeFirstListenedAtIfLess = async (
  userId: string,
  playedAt: Date,
) => {
  const id = new Types.ObjectId(userId);
  const user = await getUserFromField("_id", id, false);
  if (
    user &&
    (!user.firstListenedAt ||
      playedAt.getTime() < user.firstListenedAt.getTime())
  ) {
    await storeInUser("_id", id, { firstListenedAt: playedAt });
  }
};

export const changeSetting = <F extends keyof User>(
  field: F,
  value: User[F],
  infos: Partial<User["settings"]>,
) => {
  const toSet: Record<string, any> = {};
  const toUnset: Record<string, any> = {};
  Object.keys(infos).forEach((key) => {
    const finalValue = infos[key as keyof typeof infos];
    if (finalValue === undefined) {
      toUnset[`settings.${key}`] = 1;
    } else {
      toSet[`settings.${key}`] = finalValue;
    }
  });
  return UserModel.findOneAndUpdate(
    { [field]: value },
    { $set: toSet, $unset: toUnset },
    { returnDocument: "after" },
  );
};

export const updateLikedSongsSync = (
  userId: Types.ObjectId,
  infos: Partial<LikedSongsSync>,
) => {
  const toSet: Record<string, unknown> = {};
  Object.entries(infos).forEach(([key, value]) => {
    toSet[`likedSongsSync.${key}`] = value;
  });
  return UserModel.findByIdAndUpdate(
    userId,
    { $set: toSet },
    { returnDocument: "after" },
  );
};

export const getLikedSongsSyncUsers = () =>
  UserModel.find(
    { "likedSongsSync.enabled": true },
    "-tracks -accessToken -refreshToken",
  );

// Syncs interrupted by a restart of the server
export const resetRunningLikedSongsSyncs = () =>
  UserModel.updateMany(
    { "likedSongsSync.status": "syncing" },
    { $set: { "likedSongsSync.status": "idle" } },
  );

export const addTrackIdsToUser = async (
  id: string,
  infos: Omit<Infos, "owner">[],
) => {
  const realInfos = infos.map((info) => ({
    ...info,
    owner: new Types.ObjectId(id),
  }));
  const infosSaved = await InfosModel.create(realInfos);
  return UserModel.findByIdAndUpdate(id, {
    $push: { tracks: { $each: infosSaved.map((e) => e._id) } },
  });
};

export const getCloseTrackId = async (
  userId: string,
  trackId: string,
  date: Date,
  secondsPlusMinus: number,
) => {
  const startDate = new Date(date.getTime());
  const endDate = new Date(date.getTime());
  startDate.setSeconds(startDate.getSeconds() - secondsPlusMinus);
  endDate.setSeconds(endDate.getSeconds() + secondsPlusMinus);
  return InfosModel.find({
    owner: userId,
    id: trackId,
    played_at: { $gt: startDate, $lt: endDate },
  });
};

export const getUserInfoCount = async (userId: string) => {
  return InfosModel.countDocuments({ owner: new Types.ObjectId(userId) });
};

export const getPossibleDuplicates = async (
  userId: string,
  secondsPlusMinus: number,
  count: number,
  offset: number,
) => {
  return InfosModel.aggregate([
    { $match: { owner: new Types.ObjectId(userId) } },
    { $sort: { played_at: 1 } },
    { $skip: offset },
    { $limit: count },
    { $group: { _id: "$id", infos: { $push: "$$ROOT" } } },
    {
      $addFields: {
        a: {
          $reduce: {
            input: "$infos",
            initialValue: { duplicates: [] },
            in: {
              last: "$$this",
              duplicates: {
                $concatArrays: [
                  "$$value.duplicates",
                  {
                    $cond: {
                      if: {
                        $and: [
                          { $gt: ["$$value.last.played_at", null] },
                          {
                            $lt: [
                              {
                                $subtract: [
                                  "$$this.played_at",
                                  "$$value.last.played_at",
                                ],
                              },
                              secondsPlusMinus * 1000,
                            ],
                          },
                        ],
                      },
                      then: [
                        [
                          "$$value.last",
                          "$$this",
                          {
                            $subtract: [
                              "$$this.played_at",
                              "$$value.last.played_at",
                            ],
                          },
                        ],
                      ],
                      else: [],
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
    {
      $project: {
        duplicates: "$a.duplicates",
        hasDuplicates: {
          $cond: [{ $gt: [{ $size: "$a.duplicates" }, 0] }, true, false],
        },
      },
    },
    { $match: { hasDuplicates: true } },
  ]);
};

export const getSongs = async (
  userId: string,
  offset: number,
  number: number,
  inter?: { start: Date; end: Date },
) =>
  InfosModel.aggregate([
    {
      $match: {
        owner: new Types.ObjectId(userId),
        ...(inter
          ? { played_at: { $gt: inter.start, $lt: inter.end } }
          : undefined),
        blacklistedBy: { $exists: 0 },
      },
    },
    { $sort: { played_at: -1 } },
    {
      $lookup: {
        from: "tracks",
        localField: "id",
        foreignField: "id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    { $skip: offset },
    { $limit: number },
    {
      $lookup: {
        from: "albums",
        localField: "albumId",
        foreignField: "id",
        as: "track.full_album",
      },
    },
    {
      $unwind: { path: "$track.full_album", preserveNullAndEmptyArrays: true },
    },
    {
      $lookup: {
        from: "artists",
        localField: "track.artists",
        foreignField: "id",
        as: "track.full_artists",
      },
    },
  ]);

export const getUserCount = () => UserModel.countDocuments();
export const getUser = (nb: number) =>
  UserModel.find().sort({ _id: "asc" }).skip(nb).limit(1);

export const deleteAllInfosFromUserId = (userId: string) =>
  InfosModel.deleteMany({ owner: userId });
export const deleteUser = (userId: string) =>
  UserModel.findByIdAndDelete(userId);

export const deleteAllOrphanTracks = async () => {
  const tracks = await TrackModel.aggregate([
    {
      $lookup: {
        as: "infos",
        from: "infos",
        localField: "id",
        foreignField: "id",
      },
    },
    { $match: { $expr: { $eq: [{ $size: "$infos" }, 0] } } },
  ]);

  const tracksToDelete = tracks.map((tr) => tr._id);
  await TrackModel.deleteMany({ _id: { $in: tracksToDelete } });

  const albums = await AlbumModel.aggregate([
    {
      $lookup: {
        as: "tracks",
        from: "tracks",
        localField: "id",
        foreignField: "album",
      },
    },
    { $match: { $expr: { $eq: [{ $size: "$tracks" }, 0] } } },
  ]);

  const albumsToDelete = albums.map((alb) => alb._id);
  await AlbumModel.deleteMany({ _id: { $in: albumsToDelete } });

  const artists = await ArtistModel.aggregate([
    {
      $lookup: {
        as: "albums",
        from: "albums",
        localField: "id",
        foreignField: "artists",
      },
    },
    {
      $lookup: {
        as: "tracks",
        from: "tracks",
        localField: "id",
        foreignField: "artists",
      },
    },
    {
      $match: {
        $expr: {
          $and: [
            { $eq: [{ $size: "$albums" }, 0] },
            { $eq: [{ $size: "$tracks" }, 0] },
          ],
        },
      },
    },
  ]);

  const artistsToDelete = artists.map((art) => art._id);
  await ArtistModel.deleteMany({ _id: { $in: artistsToDelete } });

  return { tracksToDelete, albumsToDelete, artistsToDelete };
};

export const getFirstInfo = async (userId: string) => {
  const infos = await InfosModel.find({ owner: userId })
    .sort({ played_at: "asc" })
    .limit(1);
  return infos[0];
};

// Deletes some plays of a user. Only the plays owned by the user are deleted,
// ids of other users' plays are silently ignored.
export const deleteUserInfos = async (userId: string, infoIds: string[]) => {
  const owner = new Types.ObjectId(userId);
  const infos = await InfosModel.find(
    { owner, _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) } },
    { _id: 1, played_at: 1 },
  );
  if (infos.length === 0) {
    return 0;
  }
  const ids = infos.map((info) => info._id);
  const { deletedCount } = await InfosModel.deleteMany({
    owner,
    _id: { $in: ids },
  });
  await UserModel.updateOne(
    { _id: owner },
    { $pull: { tracks: { $in: ids } } },
  );

  // Keep firstListenedAt in sync if the first play was deleted
  const user = await UserModel.findById(owner, { firstListenedAt: 1 });
  const firstListenedAt = user?.firstListenedAt?.getTime();
  if (
    firstListenedAt === undefined ||
    infos.some((info) => info.played_at.getTime() <= firstListenedAt)
  ) {
    const first = await getFirstInfo(userId);
    await UserModel.updateOne(
      { _id: owner },
      first
        ? { $set: { firstListenedAt: first.played_at } }
        : { $unset: { firstListenedAt: 1 } },
    );
  }
  return deletedCount;
};

export interface HistoryExportItem {
  played_at: Date;
  durationMs?: number;
  id: string;
  primaryArtistId?: string;
  artistIds?: string[];
  track?: { name: string; uri: string };
  album?: { name: string; uri: string };
  artists: { id: string; name: string; uri: string }[];
}

// Every play of a user, oldest first, with the names needed by the export.
// Plays are read with a cursor and names are resolved by batches (like the
// Last.fm export), so that a large history is never loaded at once; $lookup
// stages per play were several times slower.
export async function* getHistoryExport(
  userId: string,
): AsyncGenerator<HistoryExportItem> {
  const tracks = new NameCache<{ name: string; uri: string }>(async (ids) =>
    (
      await TrackModel.find(
        { id: { $in: ids } },
        { _id: 0, id: 1, name: 1, uri: 1 },
      ).lean()
    ).map((t) => [t.id, { name: t.name, uri: t.uri }]),
  );
  const albums = new NameCache<{ name: string; uri: string }>(async (ids) =>
    (
      await AlbumModel.find(
        { id: { $in: ids } },
        { _id: 0, id: 1, name: 1, uri: 1 },
      ).lean()
    ).map((a) => [a.id, { name: a.name, uri: a.uri }]),
  );
  const artists = new NameCache<{ id: string; name: string; uri: string }>(
    async (ids) =>
      (
        await ArtistModel.find(
          { id: { $in: ids } },
          { _id: 0, id: 1, name: 1, uri: 1 },
        ).lean()
      ).map((a) => [a.id, { id: a.id, name: a.name, uri: a.uri }]),
  );

  type ExportedInfo = Pick<
    HistoryExportItem,
    "played_at" | "durationMs" | "id" | "primaryArtistId" | "artistIds"
  > & { albumId?: string };

  const cursor = InfosModel.find(
    { owner: new Types.ObjectId(userId) },
    {
      _id: 0,
      played_at: 1,
      durationMs: 1,
      id: 1,
      albumId: 1,
      primaryArtistId: 1,
      artistIds: 1,
    },
  )
    .sort({ played_at: 1 })
    .lean<ExportedInfo[]>()
    .cursor({ batchSize: EXPORT_BATCH_SIZE });

  const resolve = async function* (batch: ExportedInfo[]) {
    await tracks.load(batch.map((i) => i.id));
    await albums.load(compact(batch.map((i) => i.albumId)));
    await artists.load(batch.flatMap((i) => i.artistIds ?? []));
    for (const info of batch) {
      yield {
        played_at: info.played_at,
        durationMs: info.durationMs,
        id: info.id,
        primaryArtistId: info.primaryArtistId,
        artistIds: info.artistIds,
        track: tracks.get(info.id),
        album: albums.get(info.albumId),
        artists: compact((info.artistIds ?? []).map((id) => artists.get(id))),
      };
    }
  };

  try {
    let batch: ExportedInfo[] = [];
    for await (const info of cursor) {
      batch.push(info);
      if (batch.length >= EXPORT_BATCH_SIZE) {
        yield* resolve(batch);
        batch = [];
      }
    }
    yield* resolve(batch);
  } finally {
    await cursor.close();
  }
}

export const getAllAdmins = () => UserModel.find({ admin: true });

export const setUserAdmin = (userId: string, admin: boolean) =>
  UserModel.findByIdAndUpdate(userId, { admin });

export const setUserPublicToken = (userId: string, token: string | null) =>
  UserModel.findByIdAndUpdate(userId, { publicToken: token });

export const blacklistArtist = (userId: string, artistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $push: { "settings.blacklistedArtists": artistId },
  });

export const unblacklistArtist = (userId: string, artistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $pull: { "settings.blacklistedArtists": artistId },
  });

export const deleteInfos = (infoIds: string[]) =>
  InfosModel.deleteMany({
    _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) },
  });

// Users whose stats `viewer` is allowed to see: users who made their profile
// public, or everyone for an admin. Only non-sensitive fields are returned.
export const getViewableProfiles = async (viewer: User) => {
  const users = await UserModel.find(
    {
      _id: { $ne: viewer._id },
      ...(viewer.admin ? {} : { "settings.profilePublic": true }),
    },
    "username firstListenedAt settings.profilePublic",
  ).lean();
  const counts = await InfosModel.aggregate<{
    _id: Types.ObjectId;
    count: number;
  }>([
    {
      $match: {
        owner: { $in: users.map((user) => user._id) },
        blacklistedBy: { $exists: 0 },
      },
    },
    { $group: { _id: "$owner", count: { $sum: 1 } } },
  ]);
  return users.map((user) => ({
    id: user._id.toString(),
    username: user.username,
    firstListenedAt: user.firstListenedAt,
    profilePublic: user.settings?.profilePublic ?? false,
    plays: counts.find((count) => count._id.equals(user._id))?.count ?? 0,
  }));
};

// Listening time and number of plays over a period of the users who share
// their stats (`profilePublic`) and of the viewer. Unlike the community list,
// admins don't see private profiles here: the leaderboard is a comparison
// between people who opted in, not an administration tool.
export const getListeningLeaderboard = async (
  viewer: User,
  start: Date,
  end: Date,
) => {
  const users = await UserModel.find(
    { $or: [{ _id: viewer._id }, { "settings.profilePublic": true }] },
    "username",
  ).lean();
  const totals = await InfosModel.aggregate<{
    _id: Types.ObjectId;
    count: number;
    durationMs: number;
  }>([
    { $match: basicMatchUsers(users.map((user) => user._id), start, end) },
    {
      $group: {
        _id: "$owner",
        count: { $sum: 1 },
        durationMs: { $sum: "$durationMs" },
      },
    },
  ]);
  // Most listened artist of each user over the period
  const tops = await InfosModel.aggregate<{
    _id: Types.ObjectId;
    artistId: string;
  }>([
    { $match: basicMatchUsers(users.map((user) => user._id), start, end) },
    {
      $group: {
        _id: { owner: "$owner", artist: "$primaryArtistId" },
        durationMs: { $sum: "$durationMs" },
      },
    },
    { $sort: { durationMs: -1 } },
    { $group: { _id: "$_id.owner", artistId: { $first: "$_id.artist" } } },
  ]);
  const topArtists = await ArtistModel.find(
    { id: { $in: tops.map((top) => top.artistId) } },
    "id name",
  ).lean();
  return users
    .map((user) => {
      const total = totals.find((t) => t._id.equals(user._id));
      const topId = tops.find((top) => top._id.equals(user._id))?.artistId;
      const topArtist = topArtists.find((artist) => artist.id === topId);
      return {
        id: user._id.toString(),
        username: user.username,
        me: user._id.equals(viewer._id),
        count: total?.count ?? 0,
        durationMs: total?.durationMs ?? 0,
        topArtist: topArtist ? { id: topArtist.id, name: topArtist.name } : null,
      };
    })
    .sort((a, b) => b.durationMs - a.durationMs || b.count - a.count);
};
