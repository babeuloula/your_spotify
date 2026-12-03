import {
  getAllUsers,
  getPossibleDuplicates,
  deleteInfos,
  getUserInfoCount,
} from "../database";
import {
  getCompatibilityVersion,
  getMongoInfos,
  setFeatureCompatibilityVersion,
} from "../database/queries/meta";
import {
  getAdminUser,
  getTracksWithoutAlbum,
  getMissingArtistIds,
  getMissingInfoAlbumIds,
  getInfosWithoutTracks,
} from "../database/queries/tools";
import {
  getAlbums,
  getArtists,
  getTracks,
  storeTrackAlbumArtist,
} from "../spotify/dbTools";
import { getWithDefault } from "./env";
import { longWriteDbLock } from "./lock";
import { logger } from "./logger";
import { uniq } from "./misc";

const isValidId = (id: string | null | undefined): id is string =>
  typeof id === "string" && id.trim().length > 0;

// Drops null, undefined and empty ids, Spotify answers 400 to them
const validIds = (ids: (string | null | undefined)[]) =>
  uniq(ids.filter(isValidId));

export class Database {
  static async detectUpgrade() {
    if (getWithDefault("MONGO_NO_ADMIN_RIGHTS", false)) {
      return;
    }
    let infos: Awaited<ReturnType<typeof getMongoInfos>>;
    let compatibility: Awaited<ReturnType<typeof getCompatibilityVersion>>;
    try {
      infos = await getMongoInfos();
      compatibility = await getCompatibilityVersion();
    } catch (e) {
      // Restricted users and managed databases (MongoDB Atlas free tier)
      // cannot run these admin commands, do not prevent the server from
      // starting (upstream #242, #298, #324)
      logger.warn(
        "Could not read the MongoDB version, skipping the compatibility upgrade. Set MONGO_NO_ADMIN_RIGHTS=true to hide this warning",
        e,
      );
      return;
    }
    const [major, minor] = infos.versionArray;
    const [compatibilityMajor, compatibilityMinor] =
      compatibility.featureCompatibilityVersion.version.split(".");
    if (
      compatibilityMajor === undefined ||
      compatibilityMinor === undefined ||
      major === undefined ||
      minor === undefined
    ) {
      logger.warn("Could not get mongo version");
      return;
    }
    if (+compatibilityMajor > major) {
      throw new Error("Cannot downgrade the database");
    }
    if (major === +compatibilityMajor && minor === +compatibilityMinor) {
      return;
    }
    logger.info(`Setting feature compatibility version to ${major}.${minor}`);
    await setFeatureCompatibilityVersion(`${major}.${minor ?? 0}`, major);
  }

  static async fixMissingTrackData() {
    await longWriteDbLock.lock();
    try {
      await Database.fixMissingTrackDataLocked();
    } finally {
      // Never keep the lock after an error: it would block the sync loop
      longWriteDbLock.unlock();
    }
  }

  private static async fixMissingTrackDataLocked() {
    logger.info("Checking database for missing track data...");
    const user = await getAdminUser();
    if (!user) {
      logger.warn("No user is admin, cannot auto fix database");
      return;
    }
    try {
      const allInfos = await getInfosWithoutTracks();
      const trackIds = validIds(allInfos.map((e) => e.id));
      if (trackIds.length > 0) {
        logger.info(`Fixing missing tracks (${trackIds.join(",")})`);
        const tracks = await getTracks(user._id.toString(), trackIds);
        await storeTrackAlbumArtist({ tracks });
      }
      const allTracks = await getTracksWithoutAlbum();
      // A track can reference no album at all (null or empty), asking
      // Spotify for an empty id fails the whole repair (upstream #426)
      const tracksWithNoAlbumId = allTracks.filter((t) => !isValidId(t.album));
      if (tracksWithNoAlbumId.length > 0) {
        logger.warn(
          `Tracks without any album id, cannot fix them: ${tracksWithNoAlbumId
            .map((t) => t.id)
            .join(",")}`,
        );
      }
      const trackAlbumIds = validIds(allTracks.map((t) => t.album));
      if (trackAlbumIds.length > 0) {
        const tracksToFix = allTracks.filter((t) => isValidId(t.album));
        logger.info(
          `Fixing missing albums for tracks ${tracksToFix.map((track) => track.id).join(",")} (${trackAlbumIds.join(",")})`,
        );
      }
      // Listened releases of the plays, can differ from the track album
      const infoAlbumIds = validIds(await getMissingInfoAlbumIds()).filter(
        (id) => !trackAlbumIds.includes(id),
      );
      if (infoAlbumIds.length > 0) {
        logger.info(
          `Fixing missing listened albums (${infoAlbumIds.join(",")})`,
        );
      }
      const albumIds = [...trackAlbumIds, ...infoAlbumIds];
      if (albumIds.length > 0) {
        const albums = await getAlbums(user._id.toString(), albumIds);
        await storeTrackAlbumArtist({ albums });
      }
      const artistIds = validIds(await getMissingArtistIds());
      if (artistIds.length > 0) {
        logger.info(`Fixing missing artists (${artistIds.join(",")})`);
        const artists = await getArtists(user._id.toString(), artistIds);
        await storeTrackAlbumArtist({ artists });
      }
      const total = trackIds.length + albumIds.length + artistIds.length;
      if (total > 0) {
        logger.info(`Database fixed ${total} missing entries`);
      }
    } catch (e) {
      // Spotify errors are not swallowed anymore (rate limit, network...),
      // do not prevent the server from starting, this runs at every start.
      logger.error("Could not fix missing track data, will retry later", e);
    }
  }

  static async deletePossibleDuplicates() {
    const users = await getAllUsers(false);
    const allToDelete = new Set<string>();

    const duplicateBatch = 50_000;

    for (const user of users) {
      const infoCountForUser = await getUserInfoCount(user._id.toString());
      for (let i = 0; i < infoCountForUser; i += duplicateBatch) {
        const duplicates = await getPossibleDuplicates(
          user._id.toString(),
          30,
          duplicateBatch,
          i,
        );
        const nbDuplicates = duplicates.reduce((acc, curr) => {
          curr.duplicates.forEach((duplicate: any) => {
            allToDelete.add(duplicate[1]._id.toString());
          });
          return acc + curr.duplicates.length;
        }, 0);
        if (nbDuplicates > 0) {
          console.log(
            `Removing ${nbDuplicates} duplicates for user ${user.username}`,
          );
        }
      }
    }
    await deleteInfos([...allToDelete.values()]);
  }

  // Run by the migration step, before the server listens: nothing here may
  // wait for Spotify (a rate limit can last hours, the API would stay down)
  static async startup() {
    await Database.detectUpgrade();
    await Database.deletePossibleDuplicates();
  }
}
