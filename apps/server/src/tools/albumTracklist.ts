import { SpotifyAlbumTrack, SpotifyAPI } from "./apis/spotifyApi";

// In-memory cache of album tracklists fetched from Spotify. A tracklist almost
// never changes, so it is kept for a week; the number of albums is bounded to
// keep the memory usage low (least recently used albums are dropped first).
// Concurrent requests for the same album share a single Spotify call.

const MAX_ALBUMS = 500;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface Entry {
  tracks: SpotifyAlbumTrack[];
  expiresAt: number;
}

const cache = new Map<string, Entry>();
const pending = new Map<string, Promise<SpotifyAlbumTrack[] | undefined>>();

function getCached(albumId: string) {
  const entry = cache.get(albumId);
  if (!entry) {
    return undefined;
  }
  cache.delete(albumId);
  if (entry.expiresAt < Date.now()) {
    return undefined;
  }
  cache.set(albumId, entry);
  return entry.tracks;
}

function setCached(albumId: string, tracks: SpotifyAlbumTrack[]) {
  cache.set(albumId, { tracks, expiresAt: Date.now() + TTL_MS });
  while (cache.size > MAX_ALBUMS) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    cache.delete(oldest);
  }
}

// Undefined if the album does not exist on Spotify. Errors (rate limit,
// expired authorization...) are thrown and never cached.
export async function getAlbumTracklist(client: SpotifyAPI, albumId: string) {
  const cached = getCached(albumId);
  if (cached) {
    return cached;
  }
  let promise = pending.get(albumId);
  if (!promise) {
    promise = client
      .getAlbumTracks(albumId)
      .then((tracks) => {
        if (tracks) {
          setCached(albumId, tracks);
        }
        return tracks;
      })
      .finally(() => pending.delete(albumId));
    pending.set(albumId, promise);
  }
  return promise;
}
