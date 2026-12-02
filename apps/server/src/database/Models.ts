import { Schema, model } from "mongoose";

import { registerStatsCacheInvalidation } from "../tools/statsCache";
import { AlbumSchema } from "./schemas/album";
import { ArtistSchema } from "./schemas/artist";
import { GlobalPreferencesSchema } from "./schemas/globalPreference";
import { ImporterStateSchema } from "./schemas/import";
import { InfosSchema } from "./schemas/info";
import { MigrationSchema } from "./schemas/migration";
import { PlaylistSchema } from "./schemas/playlist";
import { PrivateDataSchema } from "./schemas/privateData";
import { TrackSchema } from "./schemas/track";
import { UserSchema } from "./schemas/user";

// Stats aggregations ($group, $sort) on large histories can exceed the 100MB
// in-memory limit of MongoDB, let them spill to disk instead of failing
// (MongoDB < 6 does not allow it by default)
const allowDiskUseForAggregations = (schema: Schema<any>) => {
  schema.pre("aggregate", function () {
    this.allowDiskUse(true);
  });
};

[
  UserSchema,
  InfosSchema,
  ArtistSchema,
  AlbumSchema,
  TrackSchema,
  MigrationSchema,
  GlobalPreferencesSchema,
  ImporterStateSchema,
  PrivateDataSchema,
  PlaylistSchema,
].forEach(allowDiskUseForAggregations);

// Stats are computed from these collections
[
  InfosSchema,
  TrackSchema,
  AlbumSchema,
  ArtistSchema,
  PlaylistSchema,
].forEach(registerStatsCacheInvalidation);

export const UserModel = model("User", UserSchema);
export const InfosModel = model("Infos", InfosSchema);
export const ArtistModel = model("Artist", ArtistSchema);
export const AlbumModel = model("Album", AlbumSchema);
export const TrackModel = model("Track", TrackSchema);
export const MigrationModel = model("Migration", MigrationSchema);
export const GlobalPreferencesModel = model(
  "GlobalPreference",
  GlobalPreferencesSchema,
);
export const ImporterStateModel = model("ImporterState", ImporterStateSchema);
export const PrivateDataModel = model("PrivateData", PrivateDataSchema);
export const PlaylistModel = model("Playlist", PlaylistSchema);
