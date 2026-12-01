import mongoose from "mongoose";

import { MongoInfos } from "./meta.types";

export async function getMongoInfos(): Promise<MongoInfos> {
  if (!mongoose.connection.db) {
    throw new Error("Not connected to database, this should not happen");
  }
  const admin = mongoose.connection.db.admin();
  const infos = await admin.buildInfo();
  return infos as MongoInfos;
}

export async function getCompatibilityVersion(): Promise<{
  featureCompatibilityVersion: { version: string };
  ok: number;
}> {
  if (!mongoose.connection.db) {
    throw new Error("Not connected to database, this should not happen");
  }
  const admin = mongoose.connection.db.admin();
  const compat = await admin.command({
    getParameter: 1,
    featureCompatibilityVersion: 1,
  });
  return compat as {
    featureCompatibilityVersion: { version: string };
    ok: number;
  };
}

export async function setFeatureCompatibilityVersion(
  version: string,
  currentMajor: number,
) {
  if (!mongoose.connection.db) {
    throw new Error("Not connected to database, this should not happen");
  }
  const admin = mongoose.connection.db.admin();
  const command: { setFeatureCompatibilityVersion: string; confirm?: boolean } =
    { setFeatureCompatibilityVersion: version };
  if (currentMajor >= 7) {
    command.confirm = true;
  }
  await admin.command(command);
}

const HEALTH_PING_TIMEOUT_MS = 2000;

// Only needs the ping command (no admin rights), and does not expose any
// database detail since the route is public.
export async function isDatabaseHealthy() {
  const { db } = mongoose.connection;
  if (mongoose.connection.readyState !== 1 || !db) {
    return false;
  }
  let timeout: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      db.command({ ping: 1 }),
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Database ping timed out")),
          HEALTH_PING_TIMEOUT_MS,
        );
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
