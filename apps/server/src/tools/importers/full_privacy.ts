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
  getStoredTrackAsSpotifyTrack,
  getTracksAlbumsArtists,
  storeTrackAlbumArtist,
} from "../../spotify/dbTools";
import { SpotifyAPI } from "../apis/spotifyApi";
import { pickPrimaryArtist } from "../artists";
import { logger } from "../logger";
import { minOfArray, retryPromise } from "../misc";
import { Unpack } from "../types";
import { getFromCacheString, setToCacheString } from "./cache";
import {
  DEFAULT_MIN_PLAYED_SECONDS,
  FullPrivacyImporterState,
  HistoryImporter,
  ImporterOptions,
} from "./types";

const fullPrivacyFileSchema = z.array(
  z.object({
    ts: z.string(),
    ms_played: z.number(),
    // Missing on some entries (podcasts, videos, audiobooks) depending on the
    // export: those entries are skipped, they must not fail the whole import
    spotify_track_uri: z.string().nullish(),
    master_metadata_track_name: z.string().nullish(),
    master_metadata_album_artist_name: z.string().nullish(),
  }),
);

export type FullPrivacyItem = Unpack<z.infer<typeof fullPrivacyFileSchema>>;

export class FullPrivacyImporter implements HistoryImporter<"full-privacy"> {
  private id: string;

  private userId: string;

  private elements: FullPrivacyItem[] | null;

  private currentItem: number;

  private spotifyApi: SpotifyAPI;

  private storedTrackHits: number;

  private spotifyLookups: number;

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
    this.storedTrackHits = 0;
    this.spotifyLookups = 0;
  }

  static idFromSpotifyURI = (uri: string) => uri.split(":")[2];

  search = async (spotifyId: string) =>
    retryPromise(() => this.spotifyApi.getTrack(spotifyId), 10, 30);

  // Tracks already in the database (synced or imported before, e.g. by an
  // earlier attempt of this import) are not asked to Spotify again: each
  // lookup spends the rate limit, and a big history easily gets the app
  // blocked for hours.
  findTrack = async (spotifyId: string) => {
    const stored = await getStoredTrackAsSpotifyTrack(spotifyId);
    if (stored) {
      this.storedTrackHits += 1;
      return stored;
    }
    this.spotifyLookups += 1;
    return this.search(spotifyId);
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
    await storeTrackAlbumArtist({
      tracks,
      albums,
      artists,
    });
    const finalInfos: Omit<Infos, "owner">[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]!;
      const track = tracksBySpotifyId.get(item.track.id);
      if (!track) {
        continue;
      }
      const date = new Date(item.played_at);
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
    const value = fullPrivacyFileSchema.safeParse(content);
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

    const totalContent = filesContent.reduce<FullPrivacyItem[]>((acc, curr) => {
      acc.push(...curr);
      return acc;
    }, []);

    if (!(await this.initWithJSONContent(totalContent))) {
      return false;
    }

    return true;
  };

  init = async (
    existingState: FullPrivacyImporterState | null,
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

  run = async (id: string) => {
    this.id = id;
    let items: RecentlyPlayedTrack[] = [];
    if (!this.elements) {
      return false;
    }
    for (let i = this.currentItem; i < this.elements.length; i += 1) {
      this.currentItem = i;
      logger.info(`Importing... (${i}/${this.elements.length})`);
      const content = this.elements[i]!;
      if (
        !content.spotify_track_uri ||
        !content.master_metadata_track_name ||
        !content.master_metadata_album_artist_name
      ) {
        continue;
      }
      if (content.ms_played < this.minPlayedMs) {
        // If track was played for less than the minimum listening time
        logger.info(
          `Track ${content.master_metadata_track_name} - ${content.master_metadata_album_artist_name
          } was passed, only listened for ${Math.floor(
            content.ms_played / 1000,
          )} seconds`,
        );
        continue;
      }
      const spotifyId = FullPrivacyImporter.idFromSpotifyURI(
        content.spotify_track_uri,
      );
      if (!spotifyId) {
        logger.warn(
          `Could not get spotify id from uri: ${content.spotify_track_uri}`,
        );
        continue;
      }
      // Tracks are fetched one by one anyway, look them up right away so the
      // saved progress never skips plays that are still waiting for a lookup.
      // The cache is keyed by the id of the file: Spotify may answer with
      // another (relinked) id.
      let item = getFromCacheString(this.userId.toString(), spotifyId);
      if (!item) {
        const track = await this.findTrack(spotifyId);
        item = track ? { exists: true, track } : { exists: false };
        setToCacheString(this.userId.toString(), spotifyId, item);
        if (track) {
          logger.info(
            `Adding ${track.name} - ${track.artists[0]?.name} from data`,
          );
        } else {
          logger.warn(`Track ${spotifyId} was not found on Spotify`);
        }
      }
      if (item.exists) {
        items.push({ track: item.track, played_at: content.ts });
      }
      if (items.length >= 20) {
        await this.storeItems(this.userId, items);
        items = [];
      }
    }
    if (items.length > 0) {
      await this.storeItems(this.userId, items);
      items = [];
    }
    logger.info(
      `Import done: ${this.storedTrackHits} tracks found in the database, ` +
        `${this.spotifyLookups} asked to Spotify`,
    );
    return true;
  };

  cleanup = async (filePaths: string[]) => {
    await Promise.all(filePaths.map((f) => unlink(f)));
  };
}
