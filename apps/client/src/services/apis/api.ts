import Axios from "axios";
import { AdminAccount } from "../redux/modules/admin/reducer";
import { ImporterState } from "../redux/modules/import/types";
import { Playlist, PlaylistContext } from "../redux/modules/playlist/types";
import { LikedSongsSync, User } from "../redux/modules/user/types";
import {
  Album,
  Artist,
  DateId,
  GlobalPreferences,
  Timesplit,
  Track,
  TrackWithAlbum,
  TrackInfo,
  TrackInfoWithFullArtistAlbum,
  SpotifyMe,
  CollaborativeMode,
  UnboxPromise,
  TrackWithFullArtistAlbum,
  AlbumWithFullArtist,
  ListenedPlaylist,
  PlaylistInfo,
  SpotifyImage,
} from "../types";
import { WrappedData } from "../wrapped";
import { getBasePath } from "../tools";

const axios = Axios.create({
  baseURL: (window as any as { API_ENDPOINT: string }).API_ENDPOINT,
  withCredentials: true,
});

// Add a response interceptor
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      window.location.pathname = `${getBasePath()}/login`;
    }
    return Promise.reject(error);
  },
);

// Adds latency to requests without having to use chrome latency
// const get = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   new Promise((res, rej) => {
//     setTimeout(() => axios.get(url, { params }).then(res).catch(rej), 1000);
//   });

// const post = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   new Promise((res, rej) => {
//     setTimeout(() => axios.post(url, params).then(res).catch(rej), 1000);
//   });

// const get = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   axios.get(`${url}${api.publicToken ? `?token=${api.publicToken}` : ''}`, { params });

// const post = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   axios.post(`${url}${api.publicToken ? `?token=${api.publicToken}` : ''}`, params);

// const put = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   axios.put(`${url}${api.publicToken ? `?token=${api.publicToken}` : ''}`, params);

// const delet = <T>(url: string, params: Record<string, any> = {}): Promise<{ data: T }> =>
//   axios.delete(`${url}${api.publicToken ? `?token=${api.publicToken}` : ''}`, params);

const get = <T>(
  url: string,
  params: Record<string, any> = {},
): Promise<{ data: T }> =>
  axios.get(url, {
    params: { ...params, token: api.publicToken, viewAs: api.viewAs },
  });

const post = <T>(
  url: string,
  params: Record<string, any> = {},
): Promise<{ data: T }> =>
  axios.post(url, params, { params: { token: api.publicToken } });

const put = <T>(
  url: string,
  params: Record<string, any> = {},
): Promise<{ data: T }> =>
  axios.put(url, params, { params: { token: api.publicToken } });

const delet = <T>(
  url: string,
  params: Record<string, any> = {},
): Promise<{ data: T }> =>
  axios.delete(url, { params: { ...params, token: api.publicToken } });

export type TopOrder = "asc" | "desc";

export type PlayerCommand = "play" | "pause" | "next" | "previous";

export interface PlayerState {
  isPlaying: boolean;
  progressMs: number;
  device: { name: string; type: string } | null;
  track: {
    id: string | null;
    name: string;
    durationMs: number;
    artists: { id: string | null; name: string }[];
    album: { id: string | null; name: string; images: SpotifyImage[] };
    // Has a page in the app
    known: boolean;
  };
  disallows: {
    pausing: boolean;
    resuming: boolean;
    skippingNext: boolean;
    skippingPrev: boolean;
  };
}

export type ServerLogLevel = "debug" | "info" | "warn" | "error";

export interface ServerLogLine {
  id: number;
  date: string;
  level: ServerLogLevel;
  message: string;
}


export type ArtistStatsResponse = {
  artist: Artist;
  bestPeriod: {
    _id: DateId;
    artist: {
      _id: string;
      artistInfos: { trackId: string; artistId: string };
      year: number;
      month: number;
      day: number;
      week: number;
      hour: number;
    };
    count: number;
    total: number;
  }[];
  // album is missing when it is not in the database
  firstLast: {
    first: TrackInfo & {
      artistInfos: { trackId: string; artistId: string };
      track: Omit<TrackWithAlbum, "album"> & { album?: Album };
    };
    last: TrackInfo & {
      artistInfos: { trackId: string; artistId: string };
      track: Omit<TrackWithAlbum, "album"> & { album?: Album };
    };
  };
  mostListened: { _id: string; count: number; track: TrackWithAlbum }[];
  albumMostListened: { _id: string; count: number; album: Album }[];
  // featured: plays where the artist is not the main artist of the track
  total: { count: number; featured: number };
  dayRepartition: { _id: number; count: number; duration: number }[];
  // _id is the ISO day of the week: 1 Monday ... 7 Sunday
  weekdayRepartition: { _id: number; count: number; duration: number }[];
};

export type TrackStatsResponse = {
  track: Track;
  artists: Artist[];
  // Missing when the album of the track is not in the database
  album?: Album;
  listenedOn: {
    count: number;
    album: Album;
  }[];
  bestPeriod: {
    _id: DateId;
    count: number;
    total: number;
  }[];
  firstLast: {
    first: TrackInfo;
    last: TrackInfo;
  };
  recentHistory: TrackInfo[];
  total: { count: number };
};

export type AlbumStatsResponse = {
  album: Album;
  artists: Artist[];
  tracks: { track: Track; count: number }[];
  firstLast: {
    first: TrackInfo & { track: TrackWithAlbum };
    last: TrackInfo & { track: TrackWithAlbum };
  };
};

export interface AlbumTracklistTrack {
  // Spotify id of the track on this album
  id: string;
  name: string;
  disc_number: number;
  track_number: number;
  duration_ms: number;
  artists: { id: string; name: string }[];
  // Track the plays are counted under (canonical track), null if never played
  trackId: string | null;
  count: number;
}

export interface AlbumTracklistResponse {
  tracks: AlbumTracklistTrack[];
  // Plays on this album that could not be matched to a track of the tracklist
  others: { trackId: string; name: string; count: number }[];
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  me: boolean;
  count: number;
  durationMs: number;
  // Most listened artist over the period
  topArtist: { id: string; name: string } | null;
}

export interface CommunityProfile {
  id: string;
  username: string;
  firstListenedAt?: string;
  profilePublic: boolean;
  plays: number;
}

export const api = {
  publicToken: null as string | null,
  // Id of the user whose stats are being viewed (read-only GET requests only)
  viewAs: null as string | null,

  version: () => get<{ update: boolean; version: string }>("/version"),
  spotify: () => get("/oauth/spotify"),
  logout: () => axios.post("/logout"),

  me: () => get<{ status: true; user: User } | { status: false }>("/me"),
  community: () => get<CommunityProfile[]>("/community"),
  communityLeaderboard: (start: Date, end: Date) =>
    get<LeaderboardEntry[]>("/community/leaderboard", { start, end }),
  sme: () => get<SpotifyMe>("/oauth/spotify/me"),
  globalPreferences: () => get<GlobalPreferences>("/global/preferences"),
  rename: (newName: string) => put("/rename", { newName }),
  getAccounts: () => get<AdminAccount[]>("/accounts"),
  setAdmin: (id: string, status: boolean) => put(`/admin/${id}`, { status }),
  getLogs: () => get<ServerLogLine[]>("/logs"),
  deleteUser: (id: string) => delet(`/account/${id}`),
  setGlobalPreferences: (preferences: Partial<GlobalPreferences>) =>
    post<GlobalPreferences>("/global/preferences", preferences),
  play: (id: string) => axios.post("/spotify/play", { id }),
  queue: (id: string) => axios.post("/spotify/queue", { id }),
  // Logged user only (no guest token nor viewAs). Empty data when nothing is
  // playing (204).
  player: () => axios.get<PlayerState | "">("/spotify/player"),
  playerCommand: (command: PlayerCommand) =>
    axios.post(`/spotify/player/${command}`),
  // Logged user only (no guest token nor viewAs)
  followedArtists: (ids: string[]) =>
    axios.get<{ followed: string[] }>("/spotify/following/artists", {
      params: { ids: ids.join(",") },
    }),
  lastfmExportUrl: (start?: Date) =>
    `${axios.defaults.baseURL}/spotify/history/export/lastfm${
      start ? `?start=${encodeURIComponent(start.toISOString())}` : ""
    }`,
  getTracks: (start: Date, end: Date, number: number, offset: number) =>
    get<TrackInfoWithFullArtistAlbum[]>("/spotify/gethistory", {
      number,
      offset,
      start,
      end,
    }),
  historyExportUrl: () => `${axios.defaults.baseURL}/spotify/history/export`,
  deleteHistory: (ids: string[]) =>
    axios.delete<{ deleted: number }>("/spotify/history", { data: { ids } }),
  mostListened: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ tracks: TrackWithAlbum[]; counts: number[] }[]>(
      "/spotify/most_listened",
      { start, end, timeSplit },
    ),
  mostListenedArtist: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ _id: DateId | undefined; artists: Artist[]; counts: number[] }[]>(
      "/spotify/most_listened_artist",
      { start, end, timeSplit },
    ),
  listened_to: (start: Date, end: Date) =>
    get("/spotify/listened_to", { start, end }),
  songsPer: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ count: number; _id: DateId | null; differents: number }[]>(
      "/spotify/songs_per",
      { start, end, timeSplit },
    ),
  timePer: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ count: number; _id: DateId | null }[]>("/spotify/time_per", {
      start,
      end,
      timeSplit,
    }),
  featRatio: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<
      {
        0: number;
        1: number;
        2: number;
        3: number;
        4: number;
        5: number;
        average: number;
        count: number;
        totalPeople: number;
        _id: DateId | null;
      }[]
    >("/spotify/feat_ratio", { start, end, timeSplit }),
  albumDateRatio: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ count: number; totalYear: number; _id: DateId | null }[]>(
      "/spotify/album_date_ratio",
      { start, end, timeSplit },
    ),
  bestArtistsPer: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ artists: Artist[]; counts: number[]; _id: DateId | null }[]>(
      "/spotify/best_artists_per",
      { start, end, timeSplit },
    ),
  differentArtistsPer: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<
      {
        artists: Artist[];
        counts: number[];
        differents: number;
        _id: DateId | null;
      }[]
    >("/spotify/different_artists_per", { start, end, timeSplit }),
  setSetting: (settingName: keyof User["settings"], settingValue: any) =>
    axios.post("/settings", { [settingName]: settingValue }),
  timePerHourOfDay: (start: Date, end: Date) =>
    get<
      {
        // _id is the hour of the day
        _id: number;
        count: number;
      }[]
    >("/spotify/time_per_hour_of_day", { start, end }),
  // weekday: ISO day of the week, 1 Monday ... 7 Sunday
  weekdayHour: (start: Date, end: Date) =>
    get<{ _id: { weekday: number; hour: number }; count: number }[]>(
      "/spotify/weekday_hour",
      { start, end },
    ),
  // firsts: first ever plays of a song
  discovery: (start: Date, end: Date, timeSplit: Timesplit) =>
    get<{ _id: DateId | null; plays: number; firsts: number }[]>(
      "/spotify/discovery",
      { start, end, timeSplit },
    ),
  // _id: first year of the decade
  albumDecades: (start: Date, end: Date) =>
    get<{ _id: number; count: number }[]>("/spotify/album_decades", {
      start,
      end,
    }),
  getAlbums: (ids: string[]) => get<Album[]>(`/album/${ids.join(",")}`),
  getAlbumStats: (id: string) =>
    get<AlbumStatsResponse | { code: "NEVER_LISTENED" }>(`/album/${id}/stats`),
  getAlbumTracklist: (id: string) =>
    get<AlbumTracklistResponse>(`/album/${id}/tracklist`),
  getAlbumRank: (id: string) =>
    get<{
      index: number;
      isMax: boolean;
      isMin: boolean;
      results: { id: string; count: number }[];
    }>(`/album/${id}/rank`),
  getArtists: (ids: string[]) => get<Artist[]>(`/artist/${ids.join(",")}`),
  getArtistStats: (id: string, start?: Date, end?: Date) =>
    get<ArtistStatsResponse | { code: "NEVER_LISTENED" }>(
      `/artist/${id}/stats`,
      { start, end },
    ),
  getArtistRank: (id: string, start?: Date, end?: Date) =>
    get<{
      index: number;
      isMax: boolean;
      isMin: boolean;
      results: { id: string; count: number }[];
    }>(`/artist/${id}/rank`, { start, end }),
  getArtistRankTimeline: (
    id: string,
    start: Date,
    end: Date,
    timeSplit: Timesplit,
  ) =>
    get<
      {
        _id: DateId | null;
        rank: number;
        artists: number;
        count: number;
        duration: number;
      }[]
    >(`/artist/${id}/rank_timeline`, { start, end, timeSplit }),
  search: (str: string) =>
    get<{
      artists: Artist[];
      tracks: TrackWithFullArtistAlbum[];
      albums: AlbumWithFullArtist[];
    }>(`/search/${str}`),
  getBestSongs: (
    start: Date,
    end: Date,
    nb: number,
    offset: number,
    order: TopOrder = "desc",
  ) =>
    get<
      {
        count: number;
        duration_ms: number;
        total_count: number;
        total_duration_ms: number;
        album: Album;
        artist: Artist;
        track: Track;
        track_artists: Artist[];
      }[]
    >("/spotify/top/songs", { start, end, nb, offset, order }),
  getBestArtists: (
    start: Date,
    end: Date,
    nb: number,
    offset: number,
    order: TopOrder = "desc",
  ) =>
    get<
      {
        count: number;
        duration_ms: number;
        total_count: number;
        total_duration_ms: number;
        artist: Artist;
        differents: number;
      }[]
    >("/spotify/top/artists", { start, end, nb, offset, order }),
  getBestAlbums: (
    start: Date,
    end: Date,
    nb: number,
    offset: number,
    order: TopOrder = "desc",
  ) =>
    get<
      {
        count: number;
        duration_ms: number;
        total_count: number;
        total_duration_ms: number;
        artist: Artist;
        album: Album;
        album_artists: Artist[];
      }[]
    >("/spotify/top/albums", { start, end, nb, offset, order }),
  // Rank of each item over a period, null when not listened then
  getRanks: (
    type: "songs" | "artists" | "albums",
    start: Date,
    end: Date,
    ids: string[],
  ) =>
    get<Record<string, number | null>>(`/spotify/top/${type}/ranks`, {
      start,
      end,
      ids: ids.join(","),
    }),
  getBestGenres: (start: Date, end: Date, nb: number, offset: number) =>
    get<
      {
        genre: string;
        count: number;
        duration_ms: number;
        total_count: number;
        total_duration_ms: number;
        differents: number;
        artists: {
          id: string;
          name: string;
          count: number;
          duration_ms: number;
        }[];
      }[]
    >("/spotify/top/genres", { start, end, nb, offset }),
  getBestPlaylists: (start: Date, end: Date, nb: number, offset: number) =>
    get<
      {
        playlistId: string;
        playlist?: PlaylistInfo;
        count: number;
        duration_ms: number;
        total_count: number;
        total_duration_ms: number;
      }[]
    >("/spotify/top/playlists", { start, end, nb, offset }),
  getListenedPlaylists: () => get<ListenedPlaylist[]>("/playlist/listened"),
  getImports: () => get<ImporterState[]>("/imports"),
  doImport: (files: File[], minPlayedSeconds?: number) => {
    const formData = new FormData();
    if (minPlayedSeconds !== undefined) {
      formData.append("minPlayedSeconds", String(minPlayedSeconds));
    }
    files.forEach((file) => {
      formData.append("imports", file);
    });
    return axios.post("/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  retryImport: (existingStateId: string) =>
    post("/import/retry", { existingStateId }),
  cancelImportAutoRetry: (existingStateId: string) =>
    post("/import/cancel-retry", { existingStateId }),
  cleanupImport: (id: string) => delet(`/import/clean/${id}`),
  collaborativeBestSongs: (
    ids: string[],
    start: Date,
    end: Date,
    mode: CollaborativeMode,
  ) =>
    get<
      ({ track: Track; album: Album; artist: Artist } & Record<
        string,
        number
      >)[]
    >("/spotify/collaborative/top/songs", { otherIds: ids, start, end, mode }),
  collaborativeBestAlbums: (
    ids: string[],
    start: Date,
    end: Date,
    mode: CollaborativeMode,
  ) =>
    get<({ album: Album; artist: Artist } & Record<string, number>)[]>(
      "/spotify/collaborative/top/albums",
      { otherIds: ids, start, end, mode },
    ),
  collaborativeBestArtists: (
    ids: string[],
    start: Date,
    end: Date,
    mode: CollaborativeMode,
  ) =>
    get<({ artist: Artist } & Record<string, number>)[]>(
      "/spotify/collaborative/top/artists",
      { otherIds: ids, start, end, mode },
    ),
  generatePublicToken: () => post<string>("/generate-public-token"),
  deletePublicToken: () => post<string>("/delete-public-token"),
  getBestSongsOfHour: (start: Date, end: Date) =>
    get<
      {
        hour: number;
        total: number;
        items: { itemId: string; total: number }[];
        full_items: Record<string, Track>;
      }[]
    >("/spotify/top/hour-repartition/songs", { start, end }),
  getBestAlbumsOfHour: (start: Date, end: Date) =>
    get<
      {
        hour: number;
        total: number;
        items: { itemId: string; total: number }[];
        full_items: Record<string, Album>;
      }[]
    >("/spotify/top/hour-repartition/albums", { start, end }),
  getBestArtistsOfHour: (start: Date, end: Date) =>
    get<
      {
        hour: number;
        total: number;
        items: { itemId: string; total: number }[];
        full_items: Record<string, Artist>;
      }[]
    >("/spotify/top/hour-repartition/artists", { start, end }),
  getPlaylists: () => get<Playlist[]>("/spotify/playlists"),
  addToPlaylist: (
    id: string | undefined,
    name: string | undefined,
    context: PlaylistContext,
  ) => post("/spotify/playlist/create", { playlistId: id, name, ...context }),
  getTrackDetails: (ids: string[]) => get<Track[]>(`/track/${ids.join(",")}`),
  getTrackStats: (id: string) =>
    get<TrackStatsResponse | { code: "NEVER_LISTENED" }>(`/track/${id}/stats`),
  getTrackRank: (id: string) =>
    get<{
      index: number;
      isMax: boolean;
      isMin: boolean;
      results: { id: string; count: number }[];
    }>(`/track/${id}/rank`),
  blacklistArtist: (artistId: string) => post(`/artist/blacklist/${artistId}`),
  unblacklistArtist: (artistId: string) =>
    post(`/artist/unblacklist/${artistId}`),
  blacklistPlaylist: (playlistId: string) =>
    post(`/playlist/blacklist/${playlistId}`),
  unblacklistPlaylist: (playlistId: string) =>
    post(`/playlist/unblacklist/${playlistId}`),
  getLongestSessions: (start: Date, end: Date) =>
    get<
      {
        sessionLength: number;
        full_tracks: Record<string, Track>;
        full_albums: Record<string, Album>;
        distanceToLast: {
          distance: {
            subtract: number;
            info: TrackInfo;
          }[];
        };
      }[]
    >("/spotify/top/sessions", { start, end }),
  getWrapped: (year: number) =>
    get<WrappedData>("/spotify/wrapped", { year }),
  getLikedSongsSync: () => get<LikedSongsSync>("/liked-songs"),
  setLikedSongsSync: (enabled: boolean) =>
    post<LikedSongsSync>("/liked-songs", { enabled }),
  syncLikedSongsNow: () => post<LikedSongsSync>("/liked-songs/sync"),
};

export const DEFAULT_ITEMS_TO_LOAD = 20;

type ApiSignature = typeof api;

export type RecordAsTuples<F, K extends keyof F = keyof F> = K extends K
  ? [K, F[K]]
  : never;
type Signatures = RecordAsTuples<ApiSignature>;
type TupleToUnbox<T extends [string, any]> = T extends [
  string,
  (...args: any[]) => Promise<{ data: any }>,
]
  ? [T[0], UnboxPromise<ReturnType<T[1]>>]
  : never;

type NamesAndReturns = TupleToUnbox<Signatures>;
export type ApiData<T extends NamesAndReturns[0]> = Extract<
  NamesAndReturns,
  [T, any]
>[1]["data"];
