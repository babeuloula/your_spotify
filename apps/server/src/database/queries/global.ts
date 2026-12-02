import { logger } from "../../tools/logger";
import { GlobalPreferencesModel } from "../Models";
import { GlobalPreferences } from "../schemas/globalPreference";

export const getGlobalPreferences = async () => {
  const preferences = await GlobalPreferencesModel.findOne();
  if (preferences) {
    return preferences;
  }
  // Normally created by the first migration; recreate the defaults if that
  // migration failed or the document was removed, instead of breaking login
  logger.warn("No global preferences found, creating the default ones");
  return GlobalPreferencesModel.findOneAndUpdate(
    {},
    {},
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
};

export const updateGlobalPreferences = async (
  modifications: Partial<GlobalPreferences> = {},
) => {
  // Make sure the document exists before updating it
  await getGlobalPreferences();
  return GlobalPreferencesModel.findOneAndUpdate({}, modifications, {
    returnDocument: "after",
  });
};
