// Spotify's "Various Artists" placeholder artist, used as the first artist of
// many compilation tracks. Attributing plays to it makes it a "best artist".
export const VARIOUS_ARTISTS_ID = "0LyfQWJT6nXafLPZqxe9Of";

const VARIOUS_ARTISTS_NAME = "various artists";

export const isVariousArtists = (artist: { id: string; name?: string }) =>
  artist.id === VARIOUS_ARTISTS_ID ||
  artist.name?.trim().toLowerCase() === VARIOUS_ARTISTS_NAME;

/**
 * Artist a play is attributed to: the first artist of the track, skipping
 * "Various Artists" when the track has another artist.
 */
export const pickPrimaryArtist = <T extends { id: string; name?: string }>(
  artists: T[],
) => artists.find((artist) => !isVariousArtists(artist)) ?? artists[0];
