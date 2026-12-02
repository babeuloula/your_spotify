import { ArtistModel, InfosModel, UserModel } from "../database/Models";
import { VARIOUS_ARTISTS_ID } from "../tools/artists";
import { logger } from "../tools/logger";
import { startMigration } from "../tools/migrations";

const BATCH_SIZE = 1000;

// Plays of tracks whose first artist is "Various Artists" were attributed to
// it. Attribute them to the next artist of the track instead, when there is
// one (see pickPrimaryArtist).
export async function up() {
  startMigration("attribute plays to another artist than Various Artists");

  const namedVariousArtists = await ArtistModel.find(
    { name: { $regex: /^\s*various artists\s*$/i } },
    { id: 1 },
  ).lean();
  const variousArtistsIds = new Set([
    VARIOUS_ARTISTS_ID,
    ...namedVariousArtists.map((artist) => artist.id),
  ]);

  // Plays of a blacklisted artist are flagged: the flag follows the artist
  // the play is now attributed to
  const blacklists = new Map<string, Set<string>>();
  for await (const user of UserModel.find(
    {},
    { "settings.blacklistedArtists": 1 },
  ).lean()) {
    blacklists.set(
      user._id.toString(),
      new Set(user.settings?.blacklistedArtists ?? []),
    );
  }

  let batch: any[] = [];
  let updated = 0;
  const flush = async () => {
    if (batch.length > 0) {
      await InfosModel.bulkWrite(batch, { ordered: false });
      updated += batch.length;
      batch = [];
    }
  };

  for await (const info of InfosModel.find(
    { primaryArtistId: { $in: [...variousArtistsIds] } },
    { owner: 1, artistIds: 1 },
  ).lean()) {
    const primaryArtistId = (info.artistIds ?? []).find(
      (id) => !variousArtistsIds.has(id),
    );
    if (!primaryArtistId) {
      continue;
    }
    const blacklisted = blacklists
      .get(info.owner.toString())
      ?.has(primaryArtistId);
    batch.push({
      updateOne: {
        filter: { _id: info._id },
        update: blacklisted
          ? { $set: { primaryArtistId, blacklistedBy: ["artist"] } }
          : { $set: { primaryArtistId }, $unset: { blacklistedBy: 1 } },
      },
    });
    if (batch.length >= BATCH_SIZE) {
      await flush();
    }
  }
  await flush();
  logger.info(`${updated} plays attributed to another artist`);
}

export async function down() {}
