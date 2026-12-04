import http from "http";

import { app } from "../app";
import { checkBlacklistConsistency, connect } from "../database";
import { likedSongsLoop } from "../spotify/likedSongs";
import { dbLoop } from "../spotify/looper";
import { Database } from "../tools/database";
import { restoreSpotifyRateLimit } from "../tools/apis/spotifyRateLimitStore";
import { get, getWithDefault } from "../tools/env";
import { resumeImportsAtStart } from "../tools/importers/importer";
import { logger } from "../tools/logger";
import { Metrics } from "../tools/metrics";

export function startServer() {
  const port = getWithDefault("PORT", 8080);
  app.set("port", port);

  const server = http.createServer(app);

  function onError(error: any) {
    if (error.syscall !== "listen") {
      throw error;
    }

    const bind = typeof port === "string" ? `Pipe ${port}` : `Port ${port}`;

    // handle specific listen errors with friendly messages
    switch (error.code) {
      case "EACCES":
        console.error(`${bind} requires elevated privileges`);
        process.exit(1);
        break;
      case "EADDRINUSE":
        console.error(`${bind} is already in use`);
        process.exit(1);
        break;
      default:
        throw error;
    }
  }

  function onListening() {
    const addr = server.address();
    const bind =
      typeof addr === "string" ? `pipe ${addr}` : `port ${addr?.port}`;
    logger.debug(`Listening on ${bind}`);
  }

  connect()
    .then(async () => {
      server.listen(port);
      server.on("error", onError);
      server.on("listening", onListening);
      // Before anything calls Spotify, and before the imports are resumed:
      // their retry is scheduled after the end of the rate limit
      await restoreSpotifyRateLimit().catch(logger.error);
      resumeImportsAtStart().catch(logger.error);
      // Needs Spotify: in the background, once the API answers
      Database.fixMissingTrackData().catch(logger.error);
      checkBlacklistConsistency().catch(logger.error);
      Metrics.initFromDatabase().catch(logger.error);
      const domain = get("CLIENT_ENDPOINT");
      if (domain.toLowerCase().includes("spotify")) {
        logger.warn(
          "Spotify was detected in CLIENT_ENDPOINT, Google might mark your entire domain as deceptive. https://github.com/Yooooomi/your_spotify/pull/254",
        );
      }
      dbLoop().catch(logger.error);
      likedSongsLoop().catch(logger.error);
    })
    .catch(console.error);
}
