import { Model } from "mongoose";

import { AlbumModel, ArtistModel, TrackModel } from "../database/Models";
import { startMigration } from "../tools/migrations";
import { normalizeForSearch } from "../tools/search";

const BATCH_SIZE = 1000;

async function backfill(model: Model<any>) {
  let batch: any[] = [];
  const flush = async () => {
    if (batch.length > 0) {
      await model.bulkWrite(batch, { ordered: false });
      batch = [];
    }
  };
  for await (const doc of model.find({}, { _id: 1, name: 1 }).lean()) {
    batch.push({
      updateOne: {
        filter: { _id: doc._id },
        update: {
          $set: { searchName: normalizeForSearch(String(doc.name ?? "")) },
        },
      },
    });
    if (batch.length >= BATCH_SIZE) {
      await flush();
    }
  }
  await flush();
}

export async function up() {
  startMigration("add normalized search name to tracks, albums and artists");

  await backfill(TrackModel);
  await backfill(AlbumModel);
  await backfill(ArtistModel);
}

export async function down() {}
