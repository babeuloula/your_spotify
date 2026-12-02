import { Types } from "mongoose";

import { getUserFromField, storeInUser } from "../../database";
import { SpotifyAlbum } from "../../database/schemas/album";
import { SpotifyArtist } from "../../database/schemas/artist";
import { SpotifyTrack } from "../../database/schemas/track";
import { SpotifyImage } from "../../database/schemas/types";
import { SpotifyReauthRequiredError } from "../errors/Spotify";
import { logger } from "../logger";
import { Metrics } from "../metrics";
import { chunk } from "../misc";
import { spotifyProvider } from "../oauth/Provider";
import { HttpError, USER_FACING_MAX_RETRY_AFTER_MS } from "./queueHttpClient";

export interface SpotifyMe {
  id: string;
  display_name: string;
}

// Simplified track object returned by `GET /albums/{id}/tracks`: no album,
// no popularity and no external ids (hence no ISRC).
export interface SpotifyAlbumTrack {
  id: string;
  name: string;
  disc_number: number;
  track_number: number;
  duration_ms: number;
  is_local: boolean;
  artists: { id: string; name: string }[];
}

interface SpotifyPlaylist {
  id: string;
  name: string;
  owner: { id: string };
}

export interface SpotifyPlaylistDetails {
  id: string;
  name: string;
  images: SpotifyImage[] | null;
  owner: { display_name?: string | null };
}

// `GET /me/player`, only the fields used
export interface SpotifyPlaybackState {
  is_playing: boolean;
  progress_ms: number | null;
  currently_playing_type: string;
  device?: { name: string; type: string } | null;
  // null for episodes, ads, or unknown content
  item: {
    id: string | null;
    name: string;
    duration_ms: number;
    artists: { id: string | null; name: string }[];
    album: { id: string | null; name: string; images: SpotifyImage[] };
  } | null;
  actions?: {
    disallows?: Partial<
      Record<
        "pausing" | "resuming" | "skipping_next" | "skipping_prev",
        boolean
      >
    >;
  };
}

export const SPOTIFY_PLAYER_COMMANDS = [
  "play",
  "pause",
  "next",
  "previous",
] as const;
export type SpotifyPlayerCommand = (typeof SPOTIFY_PLAYER_COMMANDS)[number];

export class SpotifyAPI {
  constructor(private readonly userId: string) {}

  // The account cannot authenticate on its own anymore. Discard what is left
  // and flag it, so the client knows to ask for a Spotify reconnection.
  private async requireReauth(userId: Types.ObjectId, username: string) {
    await storeInUser("_id", userId, {
      accessToken: null,
      refreshToken: null,
      spotifyReauthRequired: true,
    });
    Metrics.setReauthRequired(userId.toString(), username, true);
    return new SpotifyReauthRequiredError(username);
  }

  private async checkToken() {
    const user = await getUserFromField(
      "_id",
      new Types.ObjectId(this.userId),
      true,
    );
    let access: string | null | undefined = user?.accessToken;
    if (!user) {
      throw new Error("User not found");
    }
    if (!user.spotifyId) {
      throw new Error("User has no spotify id");
    }
    // Refresh the token if it expires in less than two minutes (1000ms * 120).
    // A missing access token also goes through the refresh, so a still valid
    // refresh token is used instead of being discarded further down.
    if (!access || Date.now() > user.expiresIn - 1000 * 120) {
      const token = user.refreshToken;
      if (!token) {
        // Nothing left to refresh with, which is how accounts that were
        // discarded before the flag existed present themselves.
        throw await this.requireReauth(user._id, user.username);
      }
      let infos;
      try {
        infos = await spotifyProvider.refresh(token);
      } catch (e) {
        if (
          e instanceof HttpError &&
          e.status === 400 &&
          e.body.includes("invalid_grant")
        ) {
          // Spotify expires refresh tokens six months after the authorization
          // and asks us to discard them instead of retrying.
          throw await this.requireReauth(user._id, user.username);
        }
        throw e;
      }

      await storeInUser("_id", user._id, infos);
      logger.info(`Refreshed token for ${user.username}`);
      access = infos.accessToken;
    }
    if (!access) {
      throw await this.requireReauth(user._id, user.username);
    }
    return spotifyProvider.getHttpClient(access);
  }

  public async raw(url: string) {
    const client = await this.checkToken();
    return client.get(url);
  }

  public async playTrack(trackUri: string) {
    const client = await this.checkToken();
    return client.put("/me/player/play", { data: { uris: [trackUri] } });
  }

  public async queueTrack(trackUri: string) {
    const client = await this.checkToken();
    return client.post("/me/player/queue", { params: { uri: trackUri } });
  }

  // Whether the user follows each of the given artists, in the same order.
  // Spotify accepts at most 50 ids per call.
  public async followsArtists(ids: string[]) {
    const followed: boolean[] = [];
    for (const chk of chunk(ids, 50)) {
      const client = await this.checkToken();
      const res = await client.get<boolean[]>("/me/following/contains", {
        params: { type: "artist", ids: chk.join(",") },
        priority: "high",
        maxRetryAfterMs: USER_FACING_MAX_RETRY_AFTER_MS,
      });
      followed.push(...chk.map((_, i) => res.data[i] === true));
    }
    return followed;
  }

  // Current playback of the user, undefined when nothing is playing
  public async playbackState() {
    const client = await this.checkToken();
    const res = await client.get<SpotifyPlaybackState | undefined>(
      "/me/player",
      { priority: "high", maxRetryAfterMs: USER_FACING_MAX_RETRY_AFTER_MS },
    );
    return res.status === 204 ? undefined : res.data;
  }

  public async playerCommand(command: SpotifyPlayerCommand) {
    const client = await this.checkToken();
    const config = {
      priority: "high" as const,
      maxRetryAfterMs: USER_FACING_MAX_RETRY_AFTER_MS,
    };
    switch (command) {
      case "play":
        return client.put("/me/player/play", config);
      case "pause":
        return client.put("/me/player/pause", config);
      case "next":
        return client.post("/me/player/next", config);
      case "previous":
        return client.post("/me/player/previous", config);
    }
  }

  public async me() {
    const client = await this.checkToken();
    const res = await client.get("/me", { priority: "high" });
    return res.data as SpotifyMe;
  }

  public async playlists() {
    const items: SpotifyPlaylist[] = [];

    let nextUrl = "/me/playlists?limit=50";
    while (nextUrl) {
      const thisUrl = nextUrl;

      const client = await this.checkToken();
      const res = await client.get(thisUrl);
      nextUrl = res.data.next;
      items.push(...res.data.items);
    }
    return items;
  }

  private async handleAddIdsToPlaylist(id: string, ids: string[]) {
    const chunks = chunk(ids, 100);
    for (let i = 0; i < chunks.length; i += 1) {
      const chk = chunks[i]!;

      const client = await this.checkToken();
      await client.post(`/playlists/${id}/tracks`, {
        data: { uris: chk.map((trackId) => `spotify:track:${trackId}`) },
      });
    }
  }

  public async addToPlaylist(id: string, ids: string[]) {
    await this.checkToken();
    return this.handleAddIdsToPlaylist(id, ids);
  }

  public async createPlaylist(name: string, ids: string[]) {
    const client = await this.checkToken();
    const { data } = await client.post(`/me/playlists`, {
      data: { name, public: true, collaborative: false, description: "" },
    });
    return this.handleAddIdsToPlaylist(data.id, ids);
  }

  // Only a missing or invalid id means the item does not exist. Any other
  // error (rate limit, network, expired authorization) is thrown, otherwise
  // callers would drop the item as if it did not exist on Spotify.
  private async getItem<T>(path: string) {
    try {
      const client = await this.checkToken();
      const res = await client.get(path);
      return res.data as T;
    } catch (e) {
      if (e instanceof HttpError && (e.status === 400 || e.status === 404)) {
        return undefined;
      }
      throw e;
    }
  }

  async getTrack(id: string) {
    return this.getItem<SpotifyTrack>(`/tracks/${id}`);
  }

  async getTracks(spotifyIds: string[]) {
    const tracks: (SpotifyTrack | undefined)[] = [];
    for (const id of spotifyIds) {
      const track = await this.getTrack(id);
      tracks.push(track);
    }
    return tracks;
  }

  async getAlbum(id: string) {
    return this.getItem<SpotifyAlbum>(`/albums/${id}`);
  }

  async getAlbums(spotifyIds: string[]) {
    const albums: (SpotifyAlbum | undefined)[] = [];
    for (const id of spotifyIds) {
      const album = await this.getAlbum(id);
      albums.push(album);
    }
    return albums;
  }

  // Full tracklist of an album, following the pagination (50 tracks max per
  // page). Undefined if the album does not exist.
  async getAlbumTracks(id: string) {
    const tracks: SpotifyAlbumTrack[] = [];
    let offset = 0;
    for (;;) {
      const page = await this.getItem<{
        items: SpotifyAlbumTrack[];
        next: string | null;
      }>(`/albums/${encodeURIComponent(id)}/tracks?limit=50&offset=${offset}`);
      if (!page) {
        return offset === 0 ? undefined : tracks;
      }
      tracks.push(...page.items);
      if (!page.next || page.items.length === 0) {
        return tracks;
      }
      offset += page.items.length;
    }
  }

  async getArtist(id: string) {
    return this.getItem<SpotifyArtist>(`/artists/${id}`);
  }

  async getPlaylist(id: string) {
    return this.getItem<SpotifyPlaylistDetails>(
      `/playlists/${encodeURIComponent(id)}?fields=id,name,images,owner(display_name)`,
    );
  }

  async getArtists(spotifyIds: string[]) {
    const artists: (SpotifyArtist | undefined)[] = [];
    for (const id of spotifyIds) {
      const artist = await this.getArtist(id);
      artists.push(artist);
    }
    return artists;
  }

  public async search(track: string, artist: string) {
    try {
      const client = await this.checkToken();
      const limitedTrack = track.slice(0, 100);
      const limitedArtist = artist.slice(0, 100);
      const res = await client.get(
        `/search?q=track:${encodeURIComponent(
          limitedTrack,
        )}+artist:${encodeURIComponent(limitedArtist)}&type=track&limit=10`,
      );
      return res.data.tracks.items[0] as SpotifyTrack;
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 404) {
          return undefined;
        }
      }
      throw e;
    }
  }
}
