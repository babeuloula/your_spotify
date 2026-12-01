import { Album, Artist, Track } from "./types";

interface WrappedBucket {
  count: number;
  duration_ms: number;
}

interface WrappedTop extends WrappedBucket {
  total_count: number;
  total_duration_ms: number;
}

export interface WrappedData {
  year: number;
  timezone: string;
  start: string;
  end: string;
  /** The user's history starts during this year */
  firstYear: boolean;
  summary: WrappedBucket & {
    tracks: number;
    artists: number;
    albums: number;
    days: number;
  };
  months: (WrappedBucket & { month: number })[];
  hours: (WrappedBucket & { hour: number })[];
  /** 1 = Sunday ... 7 = Saturday */
  weekdays: (WrappedBucket & { weekday: number })[];
  firstTrack: {
    played_at: string;
    track: Track;
    album: Album;
    artists: Artist[];
  } | null;
  discoveries: {
    count: number;
    top: (WrappedBucket & { artist: Artist }) | null;
  };
  longestSession: {
    sessionLength: number;
    count: number;
    start: string;
  } | null;
  topArtists: (WrappedTop & { artist: Artist })[];
  topTracks: (WrappedTop & {
    track: Track;
    album: Album;
    track_artists: Artist[];
  })[];
  topAlbums: (WrappedTop & { album: Album; album_artists: Artist[] })[];
  topGenres: (WrappedTop & { genre: string })[];
}

/**
 * Wrapped season starts in December: the current year is shown from then on,
 * the last complete year before.
 */
export function getDefaultWrappedYear(firstListenedAt: string | undefined) {
  const now = new Date();
  const year =
    now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
  const firstYear = firstListenedAt
    ? new Date(firstListenedAt).getFullYear()
    : year;
  return Math.max(year, firstYear);
}

export function getWrappedYears(firstListenedAt: string | undefined) {
  const current = new Date().getFullYear();
  const first = firstListenedAt
    ? new Date(firstListenedAt).getFullYear()
    : current;
  const years: number[] = [];
  for (let year = current; year >= Math.min(first, current); year -= 1) {
    years.push(year);
  }
  return years;
}
