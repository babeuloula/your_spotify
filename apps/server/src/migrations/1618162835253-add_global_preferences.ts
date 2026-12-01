import { GlobalPreferencesModel } from "../database/Models";
import { startMigration } from "../tools/migrations";

export const up = async () => {
  startMigration("Global preferences");
  // The server recreates missing preferences on its own, don't duplicate them
  if (await GlobalPreferencesModel.exists({})) {
    return;
  }
  await GlobalPreferencesModel.create({});
};

export const down = async () => {
  await GlobalPreferencesModel.findOneAndDelete();
};
