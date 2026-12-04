import { getWithDefault } from "../env";
import { QueuedHttpClientFactory } from "./queueHttpClient";

// One request per second at most: about 3 600 requests an hour, slow but
// steady, where a burst gets the app blocked by Spotify for up to a day
const DEFAULT_SPOTIFY_MIN_REQUEST_INTERVAL_MS = 1000;

export const spotifyHttpClientFactory = new QueuedHttpClientFactory({
  baseURL: "https://api.spotify.com/v1",
  headers: { "Content-Type": "application/json" },
  minRequestIntervalMs: getWithDefault(
    "SPOTIFY_MIN_REQUEST_INTERVAL_MS",
    DEFAULT_SPOTIFY_MIN_REQUEST_INTERVAL_MS,
  ),
});

export const githubHttpClientFactory = new QueuedHttpClientFactory({
  baseURL: "https://api.github.com",
  headers: { "Content-Type": "application/json" },
});
