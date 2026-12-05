import { access } from "fs/promises";

import { Types } from "mongoose";

import { getUserFromField } from "../../database";
import {
  createImporterState,
  getImporterState,
  getRunningImporterStates,
  getScheduledImporterStates,
  getUserImporterState,
  updateImporterState,
} from "../../database/queries/importer";
import { User } from "../../database/schemas/user";
import { spotifyHttpClientFactory } from "../apis/queuedHttpClient.providers";
import { logger } from "../logger";
import { Metrics } from "../metrics";
import { clearCache } from "./cache";
import { FullPrivacyImporter } from "./full_privacy";
import { PrivacyImporter } from "./privacy";
import {
  classifyImportError,
  getRetryDelayMs,
  ImportErrorClassification,
  MAX_AUTO_RETRIES,
  shouldAutoRetry,
} from "./retryPolicy";
import {
  DEFAULT_MIN_PLAYED_SECONDS,
  HistoryImporter,
  ImporterOptions,
  ImporterStateFromType,
  ImporterStateType,
} from "./types";

const importers: {
  [typ in ImporterStateType]: (user: User) => HistoryImporter<typ>;
} = {
  privacy: (user: User) => new PrivacyImporter(user),
  "full-privacy": (user: User) => new FullPrivacyImporter(user),
} as const;

const userImporters: { [userId: string]: HistoryImporter<any> } = {};

export function canUserImport(userId: string) {
  return !(userId in userImporters);
}
export async function cleanupImport(existingStateId: string) {
  const importState = await getImporterState(existingStateId);
  if (!importState) {
    return;
  }
  const { type, status } = importState;
  if (status !== "failure") {
    return;
  }
  cancelScheduledRetry(existingStateId);
  await updateImporterState(existingStateId, {
    status: "failure-removed",
    nextRetryAt: null,
  });
  const instanceClass = importers[type];
  if (!instanceClass) {
    return;
  }
  const user = await getUserFromField("_id", importState.user, false);
  if (!user) {
    return;
  }
  const instance = instanceClass(user);
  try {
    await instance.cleanup(importState.metadata);
  } catch {
    // nothing
  }
}

const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
// setTimeout cannot wait longer (~24.8 days), the timer is armed again
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
// When the scheduled retry fires while another import of the same user is
// running, it is postponed (without counting as an attempt)
const BUSY_RETRY_DELAY_MS = 5 * 60 * 1000;

function cancelScheduledRetry(stateId: string) {
  const timer = retryTimers.get(stateId);
  if (timer) {
    clearTimeout(timer);
    retryTimers.delete(stateId);
  }
}

function scheduleRetry(stateId: string, at: Date) {
  cancelScheduledRetry(stateId);
  const delay = Math.min(
    Math.max(0, at.getTime() - Date.now()),
    MAX_TIMEOUT_MS,
  );
  retryTimers.set(
    stateId,
    setTimeout(() => {
      retryTimers.delete(stateId);
      runScheduledRetry(stateId).catch(logger.error);
    }, delay),
  );
}

async function runScheduledRetry(stateId: string) {
  const state = await getImporterState(stateId);
  // Cancelled, cleaned up or retried by hand in the meantime
  if (!state || state.status !== "failure" || !state.nextRetryAt) {
    return;
  }
  if (state.nextRetryAt.getTime() > Date.now() + 1000) {
    scheduleRetry(stateId, state.nextRetryAt);
    return;
  }
  const userId = state.user.toString();
  const otherImports = await getUserImporterState(userId);
  if (
    !canUserImport(userId) ||
    otherImports.some(
      (imp) => imp.status === "progress" && imp._id.toString() !== stateId,
    )
  ) {
    const nextRetryAt = new Date(Date.now() + BUSY_RETRY_DELAY_MS);
    await updateImporterState(stateId, { nextRetryAt });
    scheduleRetry(stateId, nextRetryAt);
    return;
  }
  const autoRetries = (state.autoRetries ?? 0) + 1;
  await updateImporterState(stateId, { autoRetries, nextRetryAt: null });
  logger.info(
    `Automatically retrying import ${stateId} ` +
      `(${autoRetries}/${MAX_AUTO_RETRIES})`,
  );
  try {
    await runImporter(stateId, state.type, userId, state.metadata, () => {});
  } catch (e) {
    // The attempt could not even start (database unavailable...)
    logger.error(e);
    await recordFailure(stateId, classifyImportError(e));
  }
}

/**
 * Marks the import as failed and schedules an automatic retry when the
 * failure is transient, the retries are not exhausted and the import still
 * makes progress.
 */
async function recordFailure(
  stateId: string,
  classification: ImportErrorClassification,
) {
  const state = await getImporterState(stateId);
  if (!state) {
    return;
  }
  const progressed =
    state.attemptStartedFrom === undefined ||
    state.attemptStartedFrom === null ||
    state.current > state.attemptStartedFrom;
  const noProgressAttempts = progressed
    ? 0
    : (state.noProgressAttempts ?? 0) + 1;
  const autoRetries = state.autoRetries ?? 0;
  const retry = shouldAutoRetry({
    classification,
    autoRetries,
    noProgressAttempts,
  });
  const nextRetryAt = retry
    ? new Date(
        Date.now() +
          getRetryDelayMs(
            autoRetries,
            spotifyHttpClientFactory.getRateLimitRemainingMs(),
          ),
      )
    : null;
  await updateImporterState(stateId, {
    status: "failure",
    lastError: classification.code,
    noProgressAttempts,
    nextRetryAt,
  });
  if (nextRetryAt) {
    scheduleRetry(stateId, nextRetryAt);
    logger.warn(
      `Import ${stateId} failed (${classification.code}), automatic retry ` +
        `${autoRetries + 1}/${MAX_AUTO_RETRIES} at ${nextRetryAt.toISOString()}`,
    );
  } else if (classification.transient) {
    logger.warn(
      `Import ${stateId} failed (${classification.code}), no more automatic ` +
        `retries (${autoRetries} done, ${noProgressAttempts} attempt(s) ` +
        "without progress)",
    );
  }
}

/**
 * Stops the automatic retries of a failed import, it can still be retried by
 * hand
 */
export async function cancelAutoRetry(stateId: string) {
  cancelScheduledRetry(stateId);
  await updateImporterState(stateId, { nextRetryAt: null });
}

/** A manual retry gets a fresh automatic retry budget */
export async function prepareManualRetry(stateId: string) {
  cancelScheduledRetry(stateId);
  await updateImporterState(stateId, {
    autoRetries: 0,
    noProgressAttempts: 0,
    nextRetryAt: null,
  });
}

// Uploaded files are stored in /tmp/imports inside the container: without a
// volume they are lost when the container is recreated (image update...) and
// the import cannot resume
const LOST_FILES_HINT =
  "The uploaded files of an import are lost when the server container is " +
  "recreated: mount a volume on /tmp/imports so that interrupted imports " +
  "can resume";

async function filesAvailable(metadata: unknown) {
  if (!Array.isArray(metadata)) {
    return true;
  }
  try {
    await Promise.all(
      metadata
        .filter((path): path is string => typeof path === "string")
        .map((path) => access(path)),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Imports that were running when the server stopped are failed, and retried
 * automatically like any transient failure. Retries scheduled before the
 * restart are armed again.
 */
export async function resumeImportsAtStart() {
  const interrupted = await getRunningImporterStates();
  for (const state of interrupted) {
    await recordFailure(state._id.toString(), {
      code: "interrupted",
      transient: true,
    });
  }
  const scheduled = await getScheduledImporterStates();
  for (const state of scheduled) {
    const stateId = state._id.toString();
    if (!(await filesAvailable(state.metadata))) {
      logger.warn(
        `The files of import ${stateId} are missing, it will not be able to ` +
          `resume. ${LOST_FILES_HINT}`,
      );
    }
    if (state.nextRetryAt && !retryTimers.has(stateId)) {
      scheduleRetry(stateId, state.nextRetryAt);
    }
  }
}

export async function runImporter<T extends ImporterStateType>(
  existingStateId: string | null,
  name: T,
  userId: string,
  requiredInitData: ImporterStateFromType<T>["metadata"],
  initDone: (success: boolean) => void,
  options?: Partial<ImporterOptions>,
) {
  const failBeforeStart = async (code: "spotify_auth" | "unknown") => {
    Metrics.importsTotal
      .labels({ status: "failure", user: userId, type: name })
      .inc();
    if (existingStateId) {
      await recordFailure(existingStateId, { code, transient: false }).catch(
        logger.error,
      );
    }
    return initDone(false);
  };
  const user = await getUserFromField("_id", new Types.ObjectId(userId), true);
  if (!user) {
    logger.error(`User with id ${userId} was not found`);
    return failBeforeStart("unknown");
  }
  const importerClass = importers[name];
  if (!importerClass) {
    logger.error(`${name} importer was not found`);
    return failBeforeStart("unknown");
  }
  if (!user.accessToken || !user.refreshToken) {
    logger.error(`User ${user.username} has no accessToken or no refreshToken`);
    return failBeforeStart("spotify_auth");
  }
  const instance = importerClass(user) as unknown as HistoryImporter<T>;
  if (userId in userImporters) {
    return initDone(false);
  }
  userImporters[userId] = instance;
  clearCache(userId);
  let existingState: ImporterStateFromType<T> | null = null;
  try {
    if (existingStateId) {
      existingState = (await getImporterState<T>(existingStateId)) ?? null;
    }
    // A retried import keeps the value it was started with
    const minPlayedSeconds =
      existingState?.minPlayedSeconds ??
      options?.minPlayedSeconds ??
      DEFAULT_MIN_PLAYED_SECONDS;
    const initedMetadata = await instance.init(
      existingState,
      requiredInitData,
      { minPlayedSeconds },
    );
    if (!initedMetadata) {
      if (existingState) {
        // The files were removed or cannot be read anymore
        if (!(await filesAvailable(existingState.metadata))) {
          logger.warn(
            `The files of import ${existingState._id.toString()} are ` +
              `missing, it is cleaned up. ${LOST_FILES_HINT}`,
          );
        }
        await recordFailure(existingState._id.toString(), {
          code: "files_unavailable",
          transient: false,
        });
        await cleanupImport(existingState._id.toString());
      }
      return initDone(false);
    }
    if (existingState) {
      await updateImporterState(existingState._id.toString(), {
        status: "progress",
        attemptStartedFrom: existingState.current,
        nextRetryAt: null,
      });
    }
    if (!existingState) {
      const data = {
        type: name,
        current: 0,
        total: initedMetadata.total,
        metadata: requiredInitData,
        minPlayedSeconds,
        status: "progress",
        attemptStartedFrom: 0,
      } as ImporterStateFromType<T>;
      existingState = (await createImporterState(
        userId,
        data,
      )) as any as ImporterStateFromType<T>;
    }
    initDone(true);
    await instance.run(existingState._id.toString());
    await instance.cleanup(requiredInitData);
    await updateImporterState(existingState._id.toString(), {
      status: "success",
      lastError: null,
      nextRetryAt: null,
    });
    Metrics.importsTotal
      .labels({ status: "success", user: userId, type: name })
      .inc();
  } catch (e) {
    logger.error(e);
    if (existingState) {
      Metrics.importsTotal
        .labels({ status: "failure", user: userId, type: name })
        .inc();
      await recordFailure(
        existingState._id.toString(),
        classifyImportError(e),
      ).catch(logger.error);
    }
    logger.error(
      "This import failed, but metadata is kept so that you can retry it later in the settings",
    );
  } finally {
    // Also reached by the early returns above, otherwise the user could not
    // import anymore until the server restarts
    clearCache(userId);
    delete userImporters[userId];
  }
}
