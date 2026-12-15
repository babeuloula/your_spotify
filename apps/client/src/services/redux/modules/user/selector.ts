import { createSelector } from "@reduxjs/toolkit";
import { RootState } from "../..";
import { getRawIntervalDetail, RawIntervalDetail } from "../../../intervals";
import { fromReduxIntervalDetail } from "./utils";

const selectUserState = (state: RootState) => state.user;

export const selectLoaded = createSelector(
  selectUserState,
  (state) => state.loaded,
);
export const selectUser = createSelector(
  selectUserState,
  (state) => state.user,
);
export const selectInterval = createSelector(
  selectUserState,
  (state) => fromReduxIntervalDetail(state.intervalDetail).interval,
);

export const selectIntervalDetail = createSelector(selectUserState, (state) =>
  fromReduxIntervalDetail(state.intervalDetail),
);

export const selectClock = createSelector(
  selectUserState,
  (state) => state.clock,
);

export const selectViewAs = createSelector(
  selectUserState,
  (state) => state.viewAs,
);

// User whose stats are displayed: user-based intervals (e.g. "All") start at
// the first listening of the viewed user
export const selectStatsUser = createSelector(selectUserState, (state) =>
  state.user && state.viewAs
    ? {
        ...state.user,
        firstListenedAt:
          state.viewAs.firstListenedAt ?? state.user.firstListenedAt,
      }
    : state.user,
);

export const selectRawIntervalDetail = createSelector(
  selectUserState,
  selectStatsUser,
  (state, user): RawIntervalDetail =>
    getRawIntervalDetail(
      fromReduxIntervalDetail(state.intervalDetail),
      user ?? undefined,
    ),
);

export const selectRawAllInterval = createSelector(
  selectStatsUser,
  // Its end follows the auto refresh
  selectClock,
  (user): RawIntervalDetail =>
    getRawIntervalDetail(
      fromReduxIntervalDetail({ type: "userbased", index: 0 }),
      user ?? undefined,
    ),
);

export const selectPublicToken = createSelector(
  selectUserState,
  (state) => state.publicToken,
);
export const selectIsPublic = createSelector(selectPublicToken, (token) =>
  Boolean(token),
);
export const selectDarkMode = createSelector(
  selectUser,
  (user) => user?.settings.darkMode ?? "follow",
);
export const selectTimezone = createSelector(
  selectUser,
  (user) => user?.settings.timezone ?? "follow",
);
export const selectDateFormat = createSelector(
  selectUser,
  (user) => user?.settings.dateFormat ?? "default",
);
export const selectLanguage = createSelector(
  selectUser,
  (user) => user?.settings.language ?? "default",
);
export const selectStatMeasurement = createSelector(
  selectUser,
  (user) => user?.settings.metricUsed ?? "number",
);
export const selectBlacklistedArtist = (artistId: string) =>
  createSelector(selectUser, (user) =>
    Boolean(user?.settings.blacklistedArtists?.find((art) => art === artistId)),
  );
export const selectBlacklistedArtists = createSelector(
  selectUser,
  (user) => user?.settings.blacklistedArtists ?? [],
);
export const selectBlacklistedPlaylists = createSelector(
  selectUser,
  (user) => user?.settings.blacklistedPlaylists ?? [],
);
export const selectSavedIntervals = createSelector(
  selectUser,
  (user) => user?.settings.savedIntervals ?? [],
);
