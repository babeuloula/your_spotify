import { readFile, unlink } from "fs/promises";

import { z } from "zod";

import {
  addTrackIdsToUser,
  getCloseTrackId,
  storeFirstListenedAtIfLess,
} from "../../database";
import { setImporterStateCurrent } from "../../database/queries/importer";
import { Infos } from "../../database/schemas/info";
import { RecentlyPlayedTrack } from "../../database/schemas/track";
import { User } from "../../database/schemas/user";
import {
  getTracksAlbumsArtists,
  storeTrackAlbumArtist,
} from "../../spotify/dbTools";
import { SpotifyAPI } from "../apis/spotifyApi";
import { pickPrimaryArtist } from "../artists";
import { logger } from "../logger";
import {
  beforeParenthesis,
  minOfArray,
  removeDiacritics,
  retryPromise,
} from "../misc";
import { Unpack } from "../types";
import { getFromCache, setToCache, SpotifyTrackCacheItem } from "./cache";
import {
  DEFAULT_MIN_PLAYED_SECONDS,
  HistoryImporter,
  ImporterOptions,
  PrivacyImporterState,
} from "./types";

// Spotify now also ships StreamingHistory_podcast_X.json next to the music
// files: its entries have podcastName/episodeName instead of
// artistName/trackName. They are skipped instead of failing the whole import.
const privacyFileSchema = z.array(
  z.object({
    endTime: z.string(),
    artistName: z.string().nullish(),
    trackName: z.string().nullish(),
    msPlayed: z.number(),
  }),
);

export type PrivacyItem = Unpack<z.infer<typeof privacyFileSchema>>;

export class PrivacyImporter implements HistoryImporter<"privacy"> {
  private id: string;

  private userId: string;

  private elements: PrivacyItem[] | null;

  private currentItem: number;

  private spotifyApi: SpotifyAPI;

  private blacklistedArtists: Set<string>;

  private minPlayedMs: number;

  constructor(user: User) {
    this.id = "";
    this.userId = user._id.toString();
    this.blacklistedArtists = new Set(user.settings.blacklistedArtists);
    this.elements = null;
    this.currentItem = 0;
    this.minPlayedMs = DEFAULT_MIN_PLAYED_SECONDS * 1000;
    this.spotifyApi = new SpotifyAPI(this.userId);
  }

  search = async (track: string, artist: string) => {
    const res = await retryPromise(
      () => this.spotifyApi.search(track, artist),
      10,
      30,
    );
    return res;
  };

  storeItems = async (userId: string, items: RecentlyPlayedTrack[]) => {
    const { tracks, albums, artists, tracksBySpotifyId } = await retryPromise(
      () =>
        getTracksAlbumsArtists(
          userId,
          items.map((it) => it.track),
          true,
        ),
      10,
      30,
    );
    await storeTrackAlbumArtist({ tracks, albums, artists });
    const finalInfos: Omit<Infos, "owner">[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]!;
      const track = tracksBySpotifyId.get(item.track.id);
      if (!track) {
        continue;
      }
      const date = new Date(`${item.played_at}Z`);
      const duplicate = await getCloseTrackId(
        this.userId.toString(),
        track.id,
        date,
        60,
      );
      const currentImportDuplicate = finalInfos.find(
        (e) => Math.abs(e.played_at.getTime() - date.getTime()) <= 60 * 1000,
      );
      if (duplicate.length > 0 || currentImportDuplicate) {
        logger.info(
          `${item.track.name} - ${item.track.artists[0]?.name} was duplicate`,
        );
        continue;
      }
      const primaryArtist = pickPrimaryArtist(item.track.artists);
      if (!primaryArtist) {
        continue;
      }
      finalInfos.push({
        played_at: date,
        id: track.id,
        primaryArtistId: primaryArtist.id,
        albumId: item.track.album.id,
        artistIds: item.track.artists.map((e) => e.id),
        durationMs: item.track.duration_ms,
        // Same as the sync loop: plays of a blacklisted artist are stored but
        // flagged, so they stay out of the stats
        ...(this.blacklistedArtists.has(primaryArtist.id)
          ? { blacklistedBy: ["artist" as const] }
          : {}),
      });
    }
    await setImporterStateCurrent(this.id, this.currentItem + 1);
    await addTrackIdsToUser(this.userId.toString(), finalInfos);
    const min = minOfArray(finalInfos, (info) => info.played_at.getTime());
    if (min) {
      const minInfo = finalInfos[min.minIndex];
      if (minInfo) {
        await storeFirstListenedAtIfLess(this.userId, minInfo.played_at);
      }
    }
  };

  initWithJSONContent = async (content: any[]) => {
    const value = privacyFileSchema.safeParse(content);
    if (value.success) {
      this.elements = value.data;
      return content;
    }
    logger.error(
      "If you submitted the right files and this error comes up, please open an issue with the following logs at https://github.com/Yooooomi/your_spotify",
      JSON.stringify(value.error.issues, null, " "),
    );
    return null;
  };

  initWithFiles = async (filePaths: string[]) => {
    const files = await Promise.all(filePaths.map((f) => readFile(f)));
    const filesContent = files.map((f) => JSON.parse(f.toString()));

    const totalContent = filesContent.reduce<PrivacyItem[]>((acc, curr) => {
      acc.push(...curr);
      return acc;
    }, []);

    if (!(await this.initWithJSONContent(totalContent))) {
      return false;
    }

    return true;
  };

  init = async (
    existingState: PrivacyImporterState | null,
    filePaths: string[],
    options: ImporterOptions,
  ) => {
    try {
      this.currentItem = existingState?.current ?? 0;
      this.minPlayedMs = options.minPlayedSeconds * 1000;
      const success = await this.initWithFiles(filePaths);
      if (success) {
        return { total: this.elements!.length };
      }
    } catch (e) {
      logger.error(e);
    }
    return null;
  };

  trySearching = async (
    artistName: string,
    trackName: string,
  ): Promise<SpotifyTrackCacheItem> => {
    let found = await this.search(
      removeDiacritics(trackName),
      removeDiacritics(artistName),
    );
    if (!found) {
      found = await this.search(
        removeDiacritics(beforeParenthesis(trackName)),
        removeDiacritics(beforeParenthesis(artistName)),
      );
    }
    if (!found) {
      return { exists: false };
    }
    return { exists: true, track: found };
  };

  run = async (id: string) => {
    this.id = id;
    let items: RecentlyPlayedTrack[] = [];
    if (!this.elements) {
      return false;
    }
    for (let i = this.currentItem; i < this.elements.length; i += 1) {
      this.currentItem = i;
      const content = this.elements[i]!;
      const { artistName, trackName } = content;
      if (!artistName || !trackName) {
        // Podcast episode or entry without metadata
        continue;
      }
      if (content.msPlayed < this.minPlayedMs) {
        // If track was played for less than the minimum listening time
        logger.info(
          `Track ${trackName} - ${artistName
          } was passed, only listened for ${Math.floor(
            content.msPlayed / 1000,
          )} seconds`,
        );
        continue;
      }
      let item = getFromCache(this.userId.toString(), trackName, artistName);
      if (!item) {
        item = await this.trySearching(artistName, trackName);
        setToCache(this.userId.toString(), trackName, artistName, item);
        if (!item.exists) {
          logger.warn(`${trackName} by ${artistName} was not found by search`);
          continue;
        }
      }
      if (!item.exists) {
        continue;
      }
      logger.info(
        `Adding ${item.track.name} - ${item.track.artists[0]?.name} from data (${i}/${this.elements.length})`,
      );
      items.push({ track: item.track, played_at: content.endTime });
      if (items.length >= 20) {
        await this.storeItems(this.userId, items);
        items = [];
      }
    }
    if (items.length > 0) {
      await this.storeItems(this.userId, items);
      items = [];
    }
    return true;
  };

  cleanup = async (filePaths: string[]) => {
    await Promise.all(filePaths.map((f) => unlink(f)));
  };
}
