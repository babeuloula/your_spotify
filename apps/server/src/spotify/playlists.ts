import {
  getPlaylistIdsToFetch,
  storePlaylist,
} from "../database/queries/playlist";
import { HttpError } from "../tools/apis/queueHttpClient";
import { SpotifyAPI } from "../tools/apis/spotifyApi";

// "spotify:playlist:<id>", or the legacy "spotify:user:<user>:playlist:<id>"
export const getPlaylistIdFromContext = (
  context: { type: string; uri: string } | null | undefined,
) => {
  if (context?.type !== "playlist") {
    return undefined;
  }
  const id = context.uri.split(":").at(-1);
  return id && /^[A-Za-z0-9]+$/.test(id) ? id : undefined;
};

// Fetches the name and cover of the playlists that are not known yet (or not
// refreshed for a while). Playlists the user is not allowed to read are
// stored as unavailable.
export const refreshPlaylists = async (
  spotifyApi: SpotifyAPI,
  playlistIds: string[],
) => {
  const toFetch = await getPlaylistIdsToFetch(playlistIds);
  for (const id of toFetch) {
    let playlist;
    try {
      playlist = await spotifyApi.getPlaylist(id);
    } catch (e) {
      if (!(e instanceof HttpError) || (e.status !== 401 && e.status !== 403)) {
        throw e;
      }
    }
    await storePlaylist(
      playlist
        ? {
            id,
            name: playlist.name,
            images: playlist.images ?? [],
            ownerName: playlist.owner?.display_name ?? undefined,
            fetchedAt: new Date(),
          }
        : { id, unavailable: true, fetchedAt: new Date() },
    );
  }
};
