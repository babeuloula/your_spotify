import { Router } from "express";
import { z } from "zod";

import { getArtists, getRankOf, ItemType } from "../database";
import {
  getAlbumSongs,
  getAlbums,
  getAlbumTracklistWithCounts,
  getFirstAndLastListenedAlbum,
} from "../database/queries/album";
import { getAlbumTracklist } from "../tools/albumTracklist";
import { logger } from "../tools/logger";
import {
  isLoggedOrGuest,
  validate,
  withHttpClient,
} from "../tools/middleware";
import { LoggedRequest, SpotifyRequest } from "../tools/types";

export const router = Router();

const getAlbumsSchema = z.object({ ids: z.string() });

router.get("/:ids", isLoggedOrGuest, async (req, res) => {
  const { ids } = validate(req.params, getAlbumsSchema);
  const albums = await getAlbums(ids.split(","));
  if (!albums || albums.length === 0) {
    res.status(404).end();
    return;
  }
  res.status(200).send(albums);
});

const getAlbumStats = z.object({ id: z.string() });

router.get("/:id/stats", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, getAlbumStats);
  const [album] = await getAlbums([id]);
  if (!album) {
    res.status(404).end();
    return;
  }
  const promises = [
    getFirstAndLastListenedAlbum(user, id),
    getAlbumSongs(user, id),
    getArtists(album.artists),
    // getTotalListeningOfAlbum(user, id),
  ];
  const [firstLast, tracks, artists] = await Promise.all(promises);
  res.status(200).send({ album, artists, firstLast, tracks });
});

router.get("/:id/rank", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, getAlbumStats);
  const [album] = await getAlbums([id]);
  if (!album) {
    res.status(404).end();
    return;
  }
  const rank = await getRankOf(ItemType.album, user, id);
  res.status(200).send(rank);
});

// Full tracklist of the album with the play count of each track. The
// tracklist comes from Spotify (cached in memory) and is fetched with the
// account of the user whose stats are viewed.
router.get(
  "/:id/tracklist",
  isLoggedOrGuest,
  withHttpClient,
  async (req, res) => {
    const { user, client } = req as LoggedRequest & SpotifyRequest;
    const { id } = validate(req.params, getAlbumStats);
    const [album] = await getAlbums([id]);
    if (!album) {
      res.status(404).end();
      return;
    }
    let tracklist;
    try {
      tracklist = await getAlbumTracklist(client, id);
    } catch (e) {
      logger.error(`Could not fetch the tracklist of album ${id}`, e);
    }
    if (!tracklist) {
      res.status(503).send({ code: "TRACKLIST_UNAVAILABLE" });
      return;
    }
    res
      .status(200)
      .send(await getAlbumTracklistWithCounts(user, id, tracklist));
  },
);
