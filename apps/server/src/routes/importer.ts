import { unlink } from "fs/promises";

import { Request, Response, Router } from "express";
import multer from "multer";
import { z } from "zod";

import {
  getImporterState,
  getUserImporterState,
} from "../database/queries/importer";
import {
  cancelAutoRetry,
  canUserImport,
  cleanupImport,
  prepareManualRetry,
  runImporter,
} from "../tools/importers/importer";
import { MAX_AUTO_RETRIES } from "../tools/importers/retryPolicy";
import { spotifyHttpClientFactory } from "../tools/apis/queuedHttpClient.providers";
import {
  ImporterStateType,
  MAX_MIN_PLAYED_SECONDS,
} from "../tools/importers/types";
import { detectImportType } from "../tools/importers/detect";
import {
  extractMatchingEntries,
  isZipFile,
  zipEntryMatchers,
} from "../tools/importers/zip";
import { logger } from "../tools/logger";
import { logged, notAlreadyImporting, validate } from "../tools/middleware";
import { LoggedRequest } from "../tools/types";

export const router = Router();

const UPLOAD_DIR = "/tmp/imports/";

const upload = multer({
  dest: UPLOAD_DIR,
  limits: {
    files: 50,
    // Big enough for the zip archive of the extended streaming history
    fileSize: 1024 * 1024 * 100, // 100 mo
  },
});

// Tried in this order when the archive has no file of the requested type
const IMPORT_TYPES: ImporterStateType[] = ["full-privacy", "privacy"];

// Uploaded zip archives (Spotify privacy export) are replaced by the history
// files they contain, other files are kept as is. The importer is then picked
// from the content of the files, `requested` (legacy routes) is only a
// fallback when it cannot be told
async function prepareImportFiles(
  files: Express.Multer.File[],
  requested: ImporterStateType | null,
) {
  const paths: string[] = [];
  try {
    for (const file of files) {
      if (await isZipFile(file.path)) {
        const order = requested
          ? [requested, ...IMPORT_TYPES.filter((t) => t !== requested)]
          : IMPORT_TYPES;
        for (const type of order) {
          const extracted = await extractMatchingEntries(
            file.path,
            UPLOAD_DIR,
            zipEntryMatchers[type],
          );
          paths.push(...extracted);
          if (extracted.length > 0) {
            break;
          }
        }
        await unlink(file.path).catch(() => {});
      } else {
        paths.push(file.path);
      }
    }
  } catch (e) {
    await Promise.all(
      [...files.map((f) => f.path), ...paths].map((path) =>
        unlink(path).catch(() => {}),
      ),
    );
    throw e;
  }
  const detected = await detectImportType(paths);
  if (detected && requested && detected !== requested) {
    logger.info(
      `Uploaded files look like a "${detected}" export, not "${requested}": importing them as such`,
    );
  }
  return { paths, type: detected ?? requested };
}

// Multipart fields sent along with the files (strings)
const uploadOptionsSchema = z.object({
  minPlayedSeconds: z.coerce
    .number()
    .int()
    .min(0)
    .max(MAX_MIN_PLAYED_SECONDS)
    .optional(),
});

function startUploadImport(requestedType: ImporterStateType | null) {
  return async (req: Request, res: Response) => {
    const { files, user } = req as LoggedRequest;

    if (!files || !Array.isArray(files) || files.length === 0) {
      res.status(400).end();
      return;
    }

    const options = uploadOptionsSchema.safeParse(req.body ?? {});
    if (!options.success) {
      await Promise.all(files.map((f) => unlink(f.path).catch(() => {})));
      res.status(400).send({ code: "INVALID_IMPORT_OPTIONS" });
      return;
    }

    if (!canUserImport(user._id.toString())) {
      res.status(400).send({ code: "ALREADY_IMPORTING" });
      return;
    }

    let paths: string[];
    let type: ImporterStateType | null;
    try {
      ({ paths, type } = await prepareImportFiles(files, requestedType));
    } catch (e) {
      logger.error("Could not extract the uploaded archive", e);
      res.status(400).send({ code: "IMPORT_INIT_FAILED" });
      return;
    }
    if (paths.length === 0) {
      res.status(400).send({ code: "NO_IMPORT_FILES" });
      return;
    }
    if (!type) {
      await Promise.all(paths.map((path) => unlink(path).catch(() => {})));
      res.status(400).send({ code: "UNRECOGNIZED_IMPORT_FILES" });
      return;
    }

    runImporter(
      null,
      type,
      user._id.toString(),
      paths,
      (success) => {
        if (success) {
          res.status(200).send({ code: "IMPORT_STARTED" });
          return;
        }
        res.status(400).send({ code: "IMPORT_INIT_FAILED" });
      },
      options.data,
    ).catch(logger.error);
  };
}

// The kind of export is detected from the uploaded files
router.post(
  "/import",
  logged,
  notAlreadyImporting,
  upload.array("imports", 50),
  startUploadImport(null),
);

// Legacy routes, the requested kind is only used when it cannot be detected
router.post(
  "/import/privacy",
  logged,
  notAlreadyImporting,
  upload.array("imports", 50),
  startUploadImport("privacy"),
);

router.post(
  "/import/full-privacy",
  logged,
  notAlreadyImporting,
  upload.array("imports", 50),
  startUploadImport("full-privacy"),
);

const retrySchema = z.object({ existingStateId: z.string() });

router.post("/import/retry", logged, notAlreadyImporting, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { existingStateId } = validate(req.body, retrySchema);

  const importState =
    await getImporterState<ImporterStateType>(existingStateId);
  if (!importState || importState.user.toString() !== user._id.toString()) {
    res.status(404).end();
    return;
  }

  if (importState.status !== "failure") {
    res.status(400).end();
    return;
  }

  await prepareManualRetry(importState._id.toString());
  runImporter(
    importState._id.toString(),
    importState.type,
    user._id.toString(),
    importState.metadata,
    (success) => {
      if (success) {
        res.status(200).send({ code: "IMPORT_STARTED" });
        return;
      }
      res.status(400).send({ code: "IMPORT_INIT_FAILED" });
      return;
    },
  ).catch(logger.error);
});

router.post("/import/cancel-retry", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { existingStateId } = validate(req.body, retrySchema);

  const importState = await getImporterState(existingStateId);
  if (!importState || importState.user.toString() !== user._id.toString()) {
    res.status(404).end();
    return;
  }
  if (importState.status !== "failure") {
    res.status(400).end();
    return;
  }
  await cancelAutoRetry(importState._id.toString());
  res.status(204).end();
});

const cleanupImportSchema = z.object({ id: z.string() });

router.delete("/import/clean/:id", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { id } = validate(req.params, cleanupImportSchema);

  const importState = await getImporterState(id);
  if (!importState) {
    res.status(404).end();
    return;
  }
  if (importState.user.toString() !== user._id.toString()) {
    res.status(404).end();
    return;
  }
  await cleanupImport(importState._id.toString());
  res.status(204).end();
});

router.get("/imports", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  // Polled by the client while an import is running
  res.setHeader("Cache-Control", "no-store");
  const states = await getUserImporterState(user._id.toString());
  // A running import waits (without failing) while Spotify rate limits the
  // server: tell when it resumes so that it does not look stuck
  const rateLimitRemainingMs =
    spotifyHttpClientFactory.getRateLimitRemainingMs();
  const pausedUntil =
    rateLimitRemainingMs > 0
      ? new Date(Date.now() + rateLimitRemainingMs).toISOString()
      : null;
  res.status(200).send(
    states.map((state) => ({
      ...state.toJSON(),
      maxAutoRetries: MAX_AUTO_RETRIES,
      pausedUntil: state.status === "progress" ? pausedUntil : null,
    })),
  );
});
