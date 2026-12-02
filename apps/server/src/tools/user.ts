import {
  deleteAllInfosFromUserId,
  deleteAllOrphanTracks,
  deleteUser as dbDeleteUser,
} from "../database";
import { longWriteDbLock } from "./lock";
import { logger } from "./logger";
import { Metrics } from "./metrics";

export const deleteUser = async (userId: string) => {
  logger.info(`Deleting user ${userId}`);
  await longWriteDbLock.lock();
  try {
    await deleteAllInfosFromUserId(userId);
    await dbDeleteUser(userId);
    await deleteAllOrphanTracks();
  } finally {
    longWriteDbLock.unlock();
  }
  await Metrics.removeUser(userId);
};
