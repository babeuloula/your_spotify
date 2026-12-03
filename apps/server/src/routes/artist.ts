import { Router } from "express";
import { z } from "zod";

import {
  getArtists,
  getFirstAndLastListened,
  getMostListenedSongOfArtist,
  bestPeriodOfArtist,
  getTotalListeningOfArtist,
  searchArtist,
  getDayRepartitionOfArtist,
  getWeekdayRepartitionOfArtist,
  blacklistArtist,
  unblacklistArtist,
  blacklistByArtist,
  unblacklistByArtist,
  getMostListenedAlbumOfArtist,
  getRankOf,
  getRankTimelineOfArtist,
  ItemType,
} from "../database";
import { isLoggedOrGuest, logged, validate } from "../tools/middleware";
import { LoggedRequest, Timesplit } from "../tools/types";
import { toDate } from "../tools/zod";

export const router = Router();

const getArtistsSchema = z.object({ ids: z.string() });

router.get("/:ids", isLoggedOrGuest, async (req, res) => {
  const { ids } = validate(req.params, getArtistsSchema);
  const artists = await getArtists(ids.split(","));
  if (!artists || artists.length === 0) {
    res.status(404).end();
    return;
  }
  res.status(200).send(artists);
});

const getArtistStats = z.object({ id: z.string() });

// Optional: without an interval, stats are computed on the whole history
const optionalInterval = z.object({
  start: z.preprocess(toDate, z.date().optional()),
  end: z.preprocess(toDate, z.date().optional()),
});

const getInterval = (query: unknown) => {
  const { start, end } = validate(query, optionalInterval);
  return start ? { start, end: end ?? new Date() } : undefined;
};

router.get("/:id/stats", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, getArtistStats);
  const interval = getInterval(req.query);

  const [artist] = await getArtists([id]);
  if (!artist) {
    res.status(404).end();
    return;
  }
  // First and last listened stay computed on the whole history
  const promises = [
    getFirstAndLastListened(user, id),
    getMostListenedSongOfArtist(user, id, 10, interval),
    getMostListenedAlbumOfArtist(user, id, interval),
    bestPeriodOfArtist(user, id, interval),
    getTotalListeningOfArtist(user, id, interval),
    getDayRepartitionOfArtist(user, id, interval),
    getWeekdayRepartitionOfArtist(user, id, interval),
  ];
  const [
    firstLast,
    mostListened,
    albumMostListened,
    bestPeriod,
    total,
    dayRepartition,
    weekdayRepartition,
  ] = await Promise.all(promises);
  if (!firstLast) {
    res.status(200).send({ code: "NEVER_LISTENED" });
    return;
  }
  res.status(200).send({
    artist,
    firstLast,
    mostListened,
    albumMostListened,
    bestPeriod,
    total: total ?? { _id: 1, count: 0, featured: 0, differents: 0 },
    dayRepartition,
    weekdayRepartition,
  });
});

router.get("/:id/rank", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, getArtistStats);
  const interval = getInterval(req.query);

  const [artist] = await getArtists([id]);
  if (!artist) {
    res.status(404).end();
    return;
  }
  const rank = await getRankOf(ItemType.artist, user, id, interval);
  // The artist may not have been listened to during the interval
  res
    .status(200)
    .send(rank ?? { index: -1, isMax: false, isMin: false, results: [] });
});

const rankTimelineSchema = z.object({
  timeSplit: z.nativeEnum(Timesplit).default(Timesplit.month),
});

router.get("/:id/rank_timeline", isLoggedOrGuest, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, getArtistStats);
  const interval = getInterval(req.query);
  const { timeSplit } = validate(req.query, rankTimelineSchema);

  const timeline = await getRankTimelineOfArtist(
    user,
    id,
    timeSplit,
    interval,
  );
  res.status(200).send(timeline);
});

const search = z.object({ query: z.string().min(3).max(64) });

router.get("/search/:query", isLoggedOrGuest, async (req, res) => {
  const { query } = validate(req.params, search);

  const results = await searchArtist(query);
  res.status(200).send(results);
});

const blacklist = z.object({ id: z.string() });

router.post("/blacklist/:id", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, blacklist);

  await blacklistArtist(user._id.toString(), id);
  await blacklistByArtist(user._id.toString(), id);
  res.status(204).end();
});

router.post("/unblacklist/:id", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, blacklist);

  await unblacklistArtist(user._id.toString(), id);
  await unblacklistByArtist(user._id.toString(), id);
  res.status(204).end();
});
