import { NextFunction, Request, Response } from "express";
import { Schema } from "mongoose";

import type { LoggedRequest } from "./types";

// In-memory cache of stats responses. Stats are aggregations over the whole
// listening history and are requested again and again with the same
// parameters (navigating between pages, several users of a shared link...),
// while the underlying data only changes when a new track is listened to,
// an import runs or metadata is updated.
//
// The whole cache is dropped on any write to the collections stats are
// computed from (see registerStatsCacheInvalidation), and the user settings
// that change results (timezone, blacklist...) are part of the key. A TTL
// bounds the staleness for writes that would bypass Mongoose middlewares.

const MAX_ENTRIES = 300;
const TTL_MS = 30 * 60 * 1000;

interface Entry {
  body: unknown;
  expiresAt: number;
}

const cache = new Map<string, Entry>();
let generation = 0;

export function clearStatsCache() {
  generation += 1;
  cache.clear();
}

function getEntry(key: string) {
  const entry = cache.get(key);
  if (!entry) {
    return undefined;
  }
  cache.delete(key);
  if (entry.expiresAt < Date.now()) {
    return undefined;
  }
  // Re-insert to keep the Map ordered from least to most recently used
  cache.set(key, entry);
  return entry;
}

function setEntry(key: string, body: unknown) {
  cache.set(key, { body, expiresAt: Date.now() + TTL_MS });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    cache.delete(oldest);
  }
}

// Must be placed after an authentication middleware setting req.user
export const statsCache = (req: Request, res: Response, next: NextFunction) => {
  const { user } = req as LoggedRequest;
  if (req.method !== "GET" || !user) {
    next();
    return;
  }

  // Responses are per user: never let a shared cache store them
  res.setHeader("Cache-Control", "private, no-store");

  const { token: _token, ...query } = req.query;
  const key = JSON.stringify([
    user._id.toString(),
    user.settings,
    req.baseUrl + req.path,
    Object.entries(query).sort(([a], [b]) => a.localeCompare(b)),
  ]);

  const entry = getEntry(key);
  if (entry) {
    res.status(200).json(entry.body);
    return;
  }

  const startGeneration = generation;
  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    // Don't store a result computed while the data was being modified
    if (res.statusCode === 200 && startGeneration === generation) {
      setEntry(key, body);
    }
    return json(body);
  };
  next();
};

const WRITE_QUERY_MIDDLEWARES = [
  "updateOne",
  "updateMany",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "findOneAndDelete",
] as const;

export function registerStatsCacheInvalidation(schema: Schema<any>) {
  schema.post("save", clearStatsCache);
  schema.post("insertMany", clearStatsCache);
  schema.post("bulkWrite", clearStatsCache);
  schema.post([...WRITE_QUERY_MIDDLEWARES], clearStatsCache);
  schema.post("deleteOne", { document: true, query: false }, clearStatsCache);
}
