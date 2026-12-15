import { createAction, createReducer } from "@reduxjs/toolkit";
import { api, CommunityProfile } from "../../../apis/api";
import {
  getPersistedIntervalDetail,
  presetIntervals,
} from "../../../intervals";
import {
  changeUsername,
  checkLogged,
  deletePublicToken,
  generateNewPublicToken,
  setDarkMode,
  setSavedIntervals,
  setProfilePublic,
} from "./thunk";
import { ReduxIntervalDetail, User } from "./types";
import { intervalDetailToRedux } from "./utils";

interface UserReducer {
  loaded: boolean;
  user: User | null;
  intervalDetail: ReduxIntervalDetail;
  publicToken: string | null;
  // Other user whose stats are being viewed, read-only
  viewAs: CommunityProfile | null;
  // Time of the last auto refresh: the periods and the data follow it
  clock: number;
}

const initialState: UserReducer = {
  loaded: false,
  user: null,
  // Interval remembered by this browser, a shared link overrides it
  intervalDetail: intervalDetailToRedux(
    getPersistedIntervalDetail() ?? presetIntervals[0],
  ),
  publicToken: null,
  viewAs: null,
  clock: Date.now(),
};

export const logout = createAction("@user/logout");
export const setDataInterval =
  createAction<ReduxIntervalDetail>("@user/set-interval");
export const setPublicToken = createAction<string | null>(
  "@user/set-public-token",
);
export const refreshClock = createAction<number>("@user/refresh-clock");
export const setViewAs = createAction<CommunityProfile | null>(
  "@user/set-view-as",
);
export default createReducer(initialState, (builder) => {
  builder.addCase(logout, (state) => {
    state.user = null;
    state.publicToken = null;
    api.publicToken = null;
    state.viewAs = null;
    api.viewAs = null;
  });

  builder.addCase(refreshClock, (state, { payload }) => {
    state.clock = payload;
  });

  builder.addCase(setViewAs, (state, { payload }) => {
    state.viewAs = payload;
    api.viewAs = payload?.id ?? null;
  });

  builder.addCase(setPublicToken, (state, { payload }) => {
    state.publicToken = payload;
    api.publicToken = payload;
  });

  builder.addCase(checkLogged.fulfilled, (state, { payload }) => {
    state.user = payload;
    state.loaded = true;
    if (state.user) {
      state.user.isGuest = !!api.publicToken;
    }
  });

  builder.addCase(changeUsername.fulfilled, (state, { meta: { arg } }) => {
    if (state.user) {
      state.user.username = arg;
    }
  });

  builder.addCase(generateNewPublicToken.fulfilled, (state, { payload }) => {
    if (!state.user) {
      return;
    }
    state.user.publicToken = payload;
  });

  builder.addCase(deletePublicToken.fulfilled, (state) => {
    if (!state.user) {
      return;
    }
    state.user.publicToken = null;
  });

  builder.addCase(setDataInterval, (state, { payload }) => {
    state.intervalDetail = payload;
  });

  builder.addCase(setDarkMode.pending, (state, { meta: { arg } }) => {
    if (!state.user) {
      return;
    }
    state.user.settings.darkMode = arg;
  });

  builder.addCase(setSavedIntervals.pending, (state, { meta: { arg } }) => {
    if (!state.user) {
      return;
    }
    state.user.settings.savedIntervals = arg;
  });

  builder.addCase(setProfilePublic.pending, (state, { meta: { arg } }) => {
    if (state.user) {
      state.user.settings.profilePublic = arg;
    }
  });

  builder.addCase(setProfilePublic.rejected, (state, { meta: { arg } }) => {
    if (state.user) {
      state.user.settings.profilePublic = !arg;
    }
  });
});
