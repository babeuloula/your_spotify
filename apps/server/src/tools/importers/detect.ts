import { open } from "fs/promises";

import { ImporterStateType } from "./types";

// Enough to read the first entry of a history file
const PEEK_SIZE = 4096;

/**
 * Guesses the kind of Spotify history file from its first bytes:
 * - account data export: `{ "endTime": ..., "msPlayed": ... }`
 * - extended streaming history: `{ "ts": ..., "ms_played": ... }`
 */
export async function detectHistoryFileType(
  path: string,
): Promise<ImporterStateType | null> {
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(PEEK_SIZE);
    const { bytesRead } = await handle.read(buffer, 0, PEEK_SIZE, 0);
    const head = buffer.subarray(0, bytesRead).toString("utf8");
    if (/"ts"\s*:/.test(head) && /"ms_played"\s*:/.test(head)) {
      return "full-privacy";
    }
    if (/"endTime"\s*:/.test(head) && /"msPlayed"\s*:/.test(head)) {
      return "privacy";
    }
    return null;
  } finally {
    await handle.close();
  }
}

/**
 * The importer to use for these files: the one their content matches when
 * they all agree, the requested one otherwise (an empty file, unknown or
 * mixed formats are left to the importer's own validation).
 */
export async function detectImportType(
  paths: string[],
  requested: ImporterStateType,
): Promise<ImporterStateType> {
  const detected = new Set<ImporterStateType>();
  for (const path of paths) {
    const type = await detectHistoryFileType(path).catch(() => null);
    if (type) {
      detected.add(type);
    }
  }
  const [only] = detected;
  return detected.size === 1 && only ? only : requested;
}
