import { Schema, Types } from "mongoose";

export interface Infos {
  owner: Types.ObjectId;
  id: string;
  albumId: string;
  primaryArtistId: string;
  artistIds: string[];
  durationMs: number;
  played_at: Date;
  blacklistedBy?: BlacklistReason[];
  // Where the track was played from (playlist, album, artist, liked
  // songs...), as given by Spotify. Only known for plays recorded by the sync
  // loop: imported history does not contain it.
  contextType?: string;
  contextUri?: string;
  // Id of the playlist the track was played from, when contextType is
  // "playlist"
  playlistId?: string;
}

export const BLACKLIST_REASONS = ["artist", "playlist"] as const;
export type BlacklistReason = (typeof BLACKLIST_REASONS)[number];

export const InfosSchema = new Schema<Infos>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User" },

    id: { type: String, index: true },
    albumId: { type: String, index: true },
    primaryArtistId: { type: String, index: true },
    artistIds: [{ type: String }],

    durationMs: { type: Number },

    played_at: { type: Date, index: true },
    blacklistedBy: {
      type: [String],
      enum: [...BLACKLIST_REASONS],
      required: false,
      default: undefined,
    },
    contextType: { type: String, required: false },
    contextUri: { type: String, required: false },
    playlistId: { type: String, required: false },
  },
  { toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

// Almost every stats query matches a user's plays over a period
InfosSchema.index({ owner: 1, played_at: 1 });
// Artist pages match every play an artist appears on (multikey index)
InfosSchema.index({ owner: 1, artistIds: 1 });
// Top playlists and the playlist blacklist only look at plays with a playlist
InfosSchema.index(
  { owner: 1, playlistId: 1 },
  { partialFilterExpression: { playlistId: { $exists: true } } },
);

InfosSchema.virtual("track", {
  ref: "Track",
  localField: "id",
  foreignField: "id",
  justOne: true,
});

InfosSchema.virtual("album", {
  ref: "Album",
  localField: "albumId",
  foreignField: "id",
  justOne: true,
});

InfosSchema.virtual("artist", {
  ref: "Artist",
  localField: "primaryArtistId",
  foreignField: "id",
  justOne: true,
});
