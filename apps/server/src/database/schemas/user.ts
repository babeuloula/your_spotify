import { Schema, Types } from "mongoose";

export type DarkModeType = "follow" | "dark" | "light";

/** Named date range saved by the user, `end: null` means "until today" */
export interface SavedInterval {
  id: string;
  name: string;
  start: Date;
  end: Date | null;
}

export const MAX_SAVED_INTERVALS = 20;

const SavedIntervalSchema = new Schema<SavedInterval>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    start: { type: Date, required: true },
    end: { type: Date, default: null },
  },
  { _id: false },
);

export type LikedSongsSyncStatus = "idle" | "syncing" | "failed";
export type LikedSongsSyncError =
  | "SPOTIFY_SCOPE_MISSING"
  | "SPOTIFY_REAUTH_REQUIRED"
  | "SPOTIFY_RATE_LIMITED"
  | "UNKNOWN";

/** Copy of the liked songs of the user into a public playlist (opt-in) */
export interface LikedSongsSync {
  enabled: boolean;
  playlistId: string | null;
  status: LikedSongsSyncStatus;
  error: LikedSongsSyncError | null;
  // Last attempt, successful or not, used to schedule the next one
  lastAttemptAt: Date | null;
  lastSyncAt: Date | null;
  trackCount: number | null;
}

export interface User {
  _id: Types.ObjectId;
  username: string;
  admin: boolean;
  spotifyId: string | null;
  expiresIn: number;
  accessToken: string | null;
  refreshToken: string | null;
  spotifyAuthDate?: Date;
  spotifyReauthRequired?: boolean;
  lastTimestamp: number;
  tracks: Schema.Types.ObjectId[];
  settings: {
    historyLine: boolean;
    preferredStatsPeriod: string;
    nbElements: number;
    metricUsed: "number" | "duration";
    darkMode: DarkModeType;
    timezone: string | undefined;
    dateFormat: string;
    language: string;
    blacklistedArtists: string[];
    // Plays from these playlists are left out of the stats
    blacklistedPlaylists: string[];
    savedIntervals: SavedInterval[];
    // Lets other logged users of the instance view this user's stats
    profilePublic: boolean;
    // Credit every artist of a track in artist rankings, not only the
    // primary one
    countFeaturedArtists: boolean;
  };
  lastImport: string | null;
  publicToken: string | null;
  firstListenedAt?: Date;
  likedSongsSync: LikedSongsSync;
}

export const UserSchema = new Schema<User>(
  {
    username: { type: String, required: true },
    admin: { type: Boolean, default: false },
    spotifyId: { type: String, required: true, unique: true, index: true },
    expiresIn: { type: Number, default: 0 },
    accessToken: { type: String, default: null },
    refreshToken: { type: String, default: null },
    spotifyAuthDate: { type: Date },
    spotifyReauthRequired: { type: Boolean },
    lastTimestamp: { type: Number, default: 0 },
    tracks: {
      type: [Schema.Types.ObjectId],
      ref: "Infos",
      select: false,
      default: [],
    },
    settings: {
      historyLine: { type: Boolean, default: true },
      preferredStatsPeriod: { type: String, default: "day" },
      nbElements: { type: Number, default: 10 },
      metricUsed: {
        type: String,
        enum: ["number", "duration"],
        default: "number",
      },
      darkMode: {
        type: String,
        enum: ["follow", "dark", "light"],
        default: "follow",
      },
      blacklistedArtists: [{ type: String }],
      blacklistedPlaylists: { type: [String], default: [] },
      timezone: { type: String, default: undefined, required: false },
      dateFormat: { type: String, required: true },
      // "default" follows the browser language
      language: { type: String, default: "default" },
      savedIntervals: { type: [SavedIntervalSchema], default: [] },
      profilePublic: { type: Boolean, default: false },
      countFeaturedArtists: { type: Boolean, default: false },
    },
    lastImport: { type: String, default: null },
    publicToken: { type: String, default: null, index: true },
    firstListenedAt: { type: Date },
    likedSongsSync: {
      enabled: { type: Boolean, default: false },
      playlistId: { type: String, default: null },
      status: {
        type: String,
        enum: ["idle", "syncing", "failed"],
        default: "idle",
      },
      error: { type: String, default: null },
      lastAttemptAt: { type: Date, default: null },
      lastSyncAt: { type: Date, default: null },
      trackCount: { type: Number, default: null },
    },
  },
  { toJSON: { virtuals: true }, toObject: { virtuals: true } },
);
