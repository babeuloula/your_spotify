import { Response, Router } from "express";
import { z } from "zod";

import { getLastfmExport, LastfmExportItem } from "../database/queries/lastfm";
import { logger } from "../tools/logger";
import { logged, validate } from "../tools/middleware";
import { LoggedRequest } from "../tools/types";
import { toDate } from "../tools/zod";

export const router = Router();

// Every field is quoted, quotes are doubled. Line breaks are replaced because
// scrobbling tools read the file line by line.
const csvField = (value: string) =>
  `"${value.replace(/[\r\n]+/g, " ").replace(/"/g, '""')}"`;

// "YYYY-MM-DD HH:MM:SS", in UTC
const formatTimestamp = (date: Date) =>
  date.toISOString().slice(0, 19).replace("T", " ");

// One scrobble per line, without header, in the format of the bulk scrobbler
// of Universal Scrobbler (also accepted by other Last.fm CSV tools):
// "artist","track","album","timestamp","album artist","duration in seconds"
export const toLastfmCsvLine = (info: LastfmExportItem) => {
  const { track, artist, durationMs } = info;
  if (!track || !artist) {
    return undefined;
  }
  return [
    artist,
    track,
    info.album ?? "",
    formatTimestamp(info.played_at),
    info.albumArtist ?? "",
    durationMs ? Math.round(durationMs / 1000).toString() : "",
  ]
    .map(csvField)
    .join(",");
};

const waitForDrain = (res: Response) =>
  new Promise<void>((resolve) => {
    const done = () => {
      res.off("drain", done);
      res.off("close", done);
      resolve();
    };
    res.on("drain", done);
    res.on("close", done);
  });

const exportSchema = z.object({
  start: z.preprocess(toDate, z.date().optional()),
  end: z.preprocess(toDate, z.date().optional()),
});

// Streams the history of the logged user (session cookie only, public tokens
// are not accepted) as a CSV that can be scrobbled to Last.fm
router.get("/history/export/lastfm", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { start, end } = validate(req.query, exportSchema);
  const plays = getLastfmExport(user._id.toString(), { start, end });
  const date = new Date().toISOString().slice(0, 10);

  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="your_spotify_lastfm_${date}.csv"`,
  );
  res.setHeader("Cache-Control", "no-store");

  try {
    // Breaking out of the loop closes the database cursor
    for await (const info of plays) {
      if (res.destroyed) {
        break;
      }
      const line = toLastfmCsvLine(info);
      if (line !== undefined && !res.write(`${line}\n`)) {
        await waitForDrain(res);
      }
    }
    if (!res.destroyed) {
      res.end();
    }
  } catch (e) {
    logger.error(e);
    // Headers are already sent, make the download fail instead of producing
    // a truncated file that looks valid
    res.destroy();
  }
});
