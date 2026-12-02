import { Router } from "express";
import { z } from "zod";

import {
  blacklistByPlaylist,
  blacklistPlaylist,
  getListenedPlaylists,
  unblacklistByPlaylist,
  unblacklistPlaylist,
} from "../database/queries/playlist";
import { logged, validate } from "../tools/middleware";
import { LoggedRequest } from "../tools/types";

export const router = Router();

// Playlists the logged user listened from, to pick the ones to blacklist
router.get("/listened", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  const result = await getListenedPlaylists(user._id.toString());
  res.status(200).send(result);
});

const blacklist = z.object({ id: z.string().regex(/^[A-Za-z0-9]{1,64}$/) });

router.post("/blacklist/:id", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, blacklist);

  await blacklistPlaylist(user._id.toString(), id);
  await blacklistByPlaylist(user._id.toString(), id);
  res.status(204).end();
});

router.post("/unblacklist/:id", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, blacklist);

  await unblacklistPlaylist(user._id.toString(), id);
  await unblacklistByPlaylist(user._id.toString(), id);
  res.status(204).end();
});
