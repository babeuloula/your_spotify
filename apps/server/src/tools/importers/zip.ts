import { createWriteStream } from "fs";
import { open, unlink } from "fs/promises";
import { join } from "path";
import { Transform } from "stream";
import { pipeline } from "stream/promises";

import { v4 } from "uuid";
import yauzl from "yauzl";

// Zip bomb protections
export const MAX_ZIP_UNCOMPRESSED_SIZE = 2 * 1024 * 1024 * 1024; // 2 GB
const MAX_EXTRACTED_FILES = 200;

// Spotify export file names, matched against the entry's base name
export const zipEntryMatchers = {
  // Account data export: StreamingHistory0.json (old format) or
  // StreamingHistory_music_0.json (podcast files are not supported)
  privacy: /^StreamingHistory(_music)?_?\d+\.json$/i,
  // Extended streaming history: Streaming_History_Audio_2020-2021_3.json
  "full-privacy": /^Streaming_History_Audio_.*\.json$/i,
} as const;

export async function isZipFile(path: string) {
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(4);
    const { bytesRead } = await handle.read(buffer, 0, 4, 0);
    return (
      bytesRead === 4 &&
      buffer[0] === 0x50 && // P
      buffer[1] === 0x4b && // K
      ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
        (buffer[2] === 0x05 && buffer[3] === 0x06)) // empty archive
    );
  } finally {
    await handle.close();
  }
}

function isUnsafePath(name: string) {
  return (
    name.includes("\0") ||
    name.startsWith("/") ||
    name.includes("\\") ||
    /^[a-z]:/i.test(name) ||
    name.split("/").includes("..")
  );
}

function openZip(path: string) {
  return new Promise<yauzl.ZipFile>((resolve, reject) => {
    yauzl.open(
      path,
      // Names are kept as buffers so that yauzl does not throw on invalid
      // ones: they are validated (and skipped) below instead
      {
        lazyEntries: true,
        autoClose: false,
        decodeStrings: false,
        validateEntrySizes: true,
      },
      (err, zip) => (err ? reject(err) : resolve(zip)),
    );
  });
}

function listEntries(zip: yauzl.ZipFile) {
  return new Promise<yauzl.Entry[]>((resolve, reject) => {
    const entries: yauzl.Entry[] = [];
    zip.on("entry", (entry: yauzl.Entry) => {
      entries.push(entry);
      zip.readEntry();
    });
    zip.on("end", () => resolve(entries));
    zip.on("error", reject);
    zip.readEntry();
  });
}

function openEntry(zip: yauzl.ZipFile, entry: yauzl.Entry) {
  return new Promise<NodeJS.ReadableStream>((resolve, reject) => {
    zip.openReadStream(entry, (err, stream) =>
      err ? reject(err) : resolve(stream),
    );
  });
}

function entryName(entry: yauzl.Entry) {
  const raw = entry.fileName as unknown as Buffer | string;
  return typeof raw === "string" ? raw : raw.toString("utf8");
}

/**
 * Extracts the entries of the zip whose base name matches `matcher` into
 * `destDir` (under random names) and returns the extracted paths.
 * The archive content is never used to build a destination path.
 */
export async function extractMatchingEntries(
  zipPath: string,
  destDir: string,
  matcher: RegExp,
) {
  const zip = await openZip(zipPath);
  const extracted: string[] = [];
  try {
    const entries = (await listEntries(zip))
      .map((entry) => ({ entry, name: entryName(entry) }))
      .filter(
        ({ name }) =>
          !name.endsWith("/") &&
          !isUnsafePath(name) &&
          matcher.test(name.split("/").pop() ?? ""),
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    if (entries.length > MAX_EXTRACTED_FILES) {
      throw new Error(`Too many matching files in archive`);
    }
    const declaredSize = entries.reduce(
      (acc, { entry }) => acc + entry.uncompressedSize,
      0,
    );
    if (declaredSize > MAX_ZIP_UNCOMPRESSED_SIZE) {
      throw new Error("Archive is too big once uncompressed");
    }

    // Declared sizes may lie, count the bytes actually written too
    let written = 0;
    for (const { entry } of entries) {
      const destination = join(destDir, `${v4()}.json`);
      const stream = await openEntry(zip, entry);
      const counter = new Transform({
        transform(chunk: Buffer, _, callback) {
          written += chunk.length;
          if (written > MAX_ZIP_UNCOMPRESSED_SIZE) {
            callback(new Error("Archive is too big once uncompressed"));
            return;
          }
          callback(null, chunk);
        },
      });
      extracted.push(destination);
      await pipeline(stream, counter, createWriteStream(destination));
    }
    return extracted;
  } catch (e) {
    await Promise.all(extracted.map((path) => unlink(path).catch(() => {})));
    throw e;
  } finally {
    zip.close();
  }
}
