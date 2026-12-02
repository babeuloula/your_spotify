import { Router } from "express";
import { z } from "zod";

import { getUserFromField, updateLikedSongsSync } from "../database";
import { User } from "../database/schemas/user";
import { sendSpotifyError } from "../tools/apis/spotifyErrors";
import { logged, validate, withHttpClient } from "../tools/middleware";
import { LoggedRequest, SpotifyRequest } from "../tools/types";
import { toBoolean } from "../tools/zod";
import { startLikedSongsSync } from "../spotify/likedSongs";

export const router = Router();

// Only the logged user (session cookie): not guests nor public tokens

const getState = async (user: User) => {
  const fresh = await getUserFromField("_id", user._id, false);
  return fresh?.likedSongsSync ?? user.likedSongsSync;
};

router.get("/", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  res.status(200).send(await getState(user));
});

const setSchema = z.object({
  enabled: z.preprocess(toBoolean, z.boolean()),
});

router.post("/", logged, withHttpClient, async (req, res) => {
  const { user, client } = req as LoggedRequest & SpotifyRequest;
  const { enabled } = validate(req.body, setSchema);

  if (!enabled) {
    // The playlist is kept on Spotify, and reused if enabled again
    await updateLikedSongsSync(user._id, { enabled: false });
    res.status(200).send(await getState(user));
    return;
  }

  try {
    // Fails right away if the authorization predates the library permission
    await client.savedTracksTotal();
  } catch (error) {
    if (sendSpotifyError(res, error)) {
      return;
    }
    throw error;
  }
  await updateLikedSongsSync(user._id, { enabled: true });
  await startLikedSongsSync(user._id);
  res.status(200).send(await getState(user));
});

router.post("/sync", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  if (!user.likedSongsSync?.enabled) {
    res.status(400).send({ code: "LIKED_SONGS_SYNC_DISABLED" });
    return;
  }
  await startLikedSongsSync(user._id);
  res.status(200).send(await getState(user));
});
