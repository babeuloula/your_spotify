import { Router } from "express";
import { Types } from "mongoose";
import { v4 } from "uuid";
import { z } from "zod";

import {
  changeSetting,
  getAllAdmins,
  getAllUsers,
  getListeningLeaderboard,
  getUserFromField,
  getViewableProfiles,
  setUserAdmin,
  setUserPublicToken,
  storeInUser,
} from "../database";
import { isDatabaseHealthy } from "../database/queries/meta";
import { MAX_SAVED_INTERVALS } from "../database/schemas/user";
import { GithubAPI } from "../tools/apis/githubApi";
import { getWithDefault } from "../tools/env";
import { getLogLines } from "../tools/logger";
import {
  admin,
  isLoggedOrGuest,
  logged,
  optionalLoggedOrGuest,
  validate,
} from "../tools/middleware";
import { clearStatsCache, statsCache } from "../tools/statsCache";
import { LoggedRequest, OptionalLoggedRequest } from "../tools/types";
import { deleteUser } from "../tools/user";
import { Version } from "../tools/version";
import { toBoolean, toDate, toNumber } from "../tools/zod";

export const router = Router();

router.get("/", (_, res) => {
  res.status(200).send("Hello !");
});

router.get("/health", async (_, res) => {
  const database = (await isDatabaseHealthy()) ? "up" : "down";
  res
    .status(database === "up" ? 200 : 503)
    .send({ status: database === "up" ? "ok" : "error", database });
});

router.post("/logout", async (_, res) => {
  res.clearCookie("token");
  res.status(200).end();
});

// Saved ranges must stay within sane bounds
const MIN_INTERVAL_DATE = new Date("2000-01-01T00:00:00.000Z");
const MAX_INTERVAL_DATE = new Date("2100-01-01T00:00:00.000Z");
const intervalDate = z.coerce
  .date()
  .refine((d) => d >= MIN_INTERVAL_DATE && d <= MAX_INTERVAL_DATE);

const savedIntervalSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(50),
    start: intervalDate,
    end: intervalDate.nullable(),
  })
  .refine((i) => i.end === null || i.start.getTime() < i.end.getTime(), {
    message: "start must be before end",
  });

const savedIntervalsSchema = z
  .array(savedIntervalSchema)
  .max(MAX_SAVED_INTERVALS)
  .refine((list) => new Set(list.map((i) => i.id)).size === list.length, {
    message: "ids must be unique",
  });

const settingsSchema = z.object({
  historyLine: z.string().transform(toBoolean).optional(),
  preferredStatsPeriod: z.enum(["day", "week", "month", "year"]).optional(),
  nbElements: z.preprocess(
    toNumber,
    z.number().min(5).max(50).default(10).optional(),
  ),
  metricUsed: z.enum(["number", "duration"]).optional(),
  darkMode: z.enum(["follow", "dark", "light"]).optional(),
  timezone: z
    .string()
    .nullable()
    .transform((e) => e ?? undefined)
    .optional(),
  dateFormat: z
    .string()
    .nullable()
    .transform((e) => e ?? undefined)
    .optional(),
  language: z.enum(["default", "en", "fr"]).optional(),
  savedIntervals: savedIntervalsSchema.optional(),
  profilePublic: z.preprocess(toBoolean, z.boolean()).optional(),
  countFeaturedArtists: z.preprocess(toBoolean, z.boolean()).optional(),
});

router.post("/settings", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const payload = validate(req.body, settingsSchema);

  await changeSetting("_id", user._id, payload);
  if (payload.profilePublic !== undefined) {
    // The cached community leaderboards include or exclude this user
    clearStatsCache();
  }
  res.status(200).end();
});

router.get("/me", optionalLoggedOrGuest, async (req, res) => {
  const { user } = req as OptionalLoggedRequest;
  if (user) {
    res.status(200).send({ status: true, user });
    return;
  }
  res.status(200).send({ status: false });
});

router.post("/generate-public-token", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  const token = v4();
  await setUserPublicToken(user._id.toString(), token);
  res.status(200).send(token);
});

router.post("/delete-public-token", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  await setUserPublicToken(user._id.toString(), null);
  res.status(200).end();
});

router.get("/accounts", isLoggedOrGuest, async (_, res) => {
  const users = await getAllUsers(false);
  res
    .status(200)
    .send(
      users.map((user) => ({
        id: user._id.toString(),
        username: user.username,
        admin: user.admin,
        firstListenedAt: user.firstListenedAt,
      })),
    );
});

// Not available to guests: only logged users can browse other profiles
router.get("/community", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  res.status(200).send(await getViewableProfiles(user));
});

const leaderboardSchema = z.object({
  start: z.preprocess(toDate, z.date()),
  end: z.preprocess(
    toDate,
    z.date().default(() => new Date()),
  ),
});

// Only users who share their stats, plus the logged user. Not available to
// guests nor through `viewAs` (`logged` only reads the session cookie).
router.get(
  "/community/leaderboard",
  logged,
  statsCache,
  async (req, res) => {
    const { user } = req as LoggedRequest;
    const { start, end } = validate(req.query, leaderboardSchema);
    res.status(200).send(await getListeningLeaderboard(user, start, end));
  },
);

const setAdmin = z.object({ id: z.string() });

const setAdminBody = z.object({ status: z.preprocess(toBoolean, z.boolean()) });

router.put("/admin/:id", logged, admin, async (req, res) => {
  const { id } = validate(req.params, setAdmin);
  const { status } = validate(req.body, setAdminBody);

  const users = await getAllAdmins();
  if (users.length <= 1 && status === false) {
    res.status(400).send({ code: "CANNOT_HAVE_ZERO_ADMIN" });
    return;
  }
  await setUserAdmin(id, status);
  res.status(204).end();
});

// Last lines printed by the server logger (secrets are redacted)
router.get("/logs", logged, admin, (_, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(getLogLines());
});

const deleteAccount = z.object({ id: z.string() });

router.delete("/account/:id", logged, admin, async (req, res) => {
  const { id } = validate(req.params, deleteAccount);

  const user = await getUserFromField("_id", new Types.ObjectId(id), false);
  if (!user) {
    res.status(404).end();
    return;
  }
  await deleteUser(id);
  res.status(204).end();
});

const rename = z.object({ newName: z.string().max(64).min(2) });

router.put("/rename", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { newName } = validate(req.body, rename);

  await storeInUser("_id", user._id, { username: newName });
  // Usernames are part of the cached community leaderboards
  clearStatsCache();
  res.status(204).end();
});

router.get("/version", async (_, res) => {
  if (getWithDefault("NODE_ENV", "development") === "development") {
    res.status(200).send({ update: false, version: "0.1.2" });
    return;
  }
  const thisOne = Version.thisOne();
  const githubVersion = await GithubAPI.lastVersion();
  if (!githubVersion) {
    res.status(200).send({ update: false, version: thisOne.toString() });
    return;
  }
  if (githubVersion.isNewerThan(thisOne)) {
    res.status(200).send({ update: true, version: thisOne.toString() });
    return;
  }
  res.status(200).send({ update: false, version: thisOne.toString() });
});
