import { Interval } from "../../../intervals";

/** Named date range saved by the user, `end: null` means "until today" */
export interface SavedInterval {
  id: string;
  name: string;
  // ISO dates
  start: string;
  end: string | null;
}

export const MAX_SAVED_INTERVALS = 20;

export type DarkModeType = "light" | "dark" | "follow";

/** Copy of the liked songs into a public playlist, see the server */
export interface LikedSongsSync {
  enabled: boolean;
  playlistId: string | null;
  status: "idle" | "syncing" | "failed";
  error:
    | "SPOTIFY_SCOPE_MISSING"
    | "SPOTIFY_REAUTH_REQUIRED"
    | "SPOTIFY_RATE_LIMITED"
    | "UNKNOWN"
    | null;
  // ISO dates
  lastAttemptAt: string | null;
  lastSyncAt: string | null;
  trackCount: number | null;
}

export interface User {
  username: string;
  admin: boolean;
  _id: string;
  id: string;
  expiresIn: number;
  // Stripped by the server before being sent to the client
  accessToken?: string | null;
  refreshToken?: string | null;
  spotifyAuthDate?: string;
  spotifyReauthRequired?: boolean;
  lastTimestamp: number;
  tracks: string[];
  settings: {
    historyLine: boolean;
    preferredStatsPeriod: string;
    nbElements: number;
    metricUsed: "number" | "duration";
    darkMode: DarkModeType;
    timezone: string | null | undefined;
    dateFormat: string;
    language?: string;
    blacklistedArtists: string[] | undefined;
    blacklistedPlaylists?: string[];
    savedIntervals?: SavedInterval[];
    profilePublic?: boolean;
    countFeaturedArtists?: boolean;
  };
  publicToken: string | null;
  firstListenedAt: string;
  isGuest: boolean;
  likedSongsSync?: LikedSongsSync;
}

export interface ReduxPresetIntervalDetail {
  type: "preset";
  index: number;
}

export interface ReduxCustomIntervalDetail {
  type: "custom";
  interval: Interval;
  untilNow?: boolean;
}

export interface ReduxUserBasedIntervalDetails {
  type: "userbased";
  index: number;
}

export type ReduxIntervalDetail =
  | ReduxPresetIntervalDetail
  | ReduxCustomIntervalDetail
  | ReduxUserBasedIntervalDetails;
