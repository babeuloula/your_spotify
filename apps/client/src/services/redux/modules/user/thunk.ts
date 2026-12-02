import { api } from "../../../apis/api";
import { DateFormatter } from "../../../date";
import i18n, { applyLanguage } from "../../../i18n";
import { myAsyncThunk } from "../../tools";
import { alertMessage } from "../message/reducer";
import { selectIsPublic } from "./selector";
import { DarkModeType, SavedInterval, User } from "./types";

export const checkLogged = myAsyncThunk<User | null, void>(
  "@user/checklogged",
  async () => {
    try {
      const { data } = await api.me();
      if (data.status) {
        if (data.user.isGuest) {
          DateFormatter.setCurrentUsedDateFormat("default");
          applyLanguage("default");
        } else {
          DateFormatter.setCurrentUsedDateFormat(data.user.settings.dateFormat);
          applyLanguage(data.user.settings.language ?? "default");
        }
        return data.user;
      } else {
        return null;
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  },
);

export const changeUsername = myAsyncThunk<void, string>(
  "@user/change-username",
  async (newName, tapi) => {
    try {
      await api.rename(newName);
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: i18n.t("messages.user.renamed", { name: newName }),
        }),
      );
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.rename_error", { name: newName }),
        }),
      );
      throw e;
    }
  },
);

export const generateNewPublicToken = myAsyncThunk<string, void>(
  "@user/generate-public-token",
  async (_, tapi) => {
    try {
      const { data: token } = await api.generatePublicToken();
      return token;
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.generate_token_error"),
        }),
      );
      throw e;
    }
  },
);

export const deletePublicToken = myAsyncThunk<string, void>(
  "@user/delete-public-token",
  async (_, tapi) => {
    try {
      const { data: token } = await api.deletePublicToken();
      return token;
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.delete_token_error"),
        }),
      );
      throw e;
    }
  },
);

export const setDarkMode = myAsyncThunk<void, DarkModeType>(
  "@user/set-dark-mode",
  async (payload, tapi) => {
    const isPublic = selectIsPublic(tapi.getState());

    try {
      if (!isPublic) {
        await api.setSetting("darkMode", payload);
      }
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.dark_mode_error"),
        }),
      );
      throw e;
    }
  },
);

/** Replaces the whole list of saved date ranges */
export const setSavedIntervals = myAsyncThunk<void, SavedInterval[]>(
  "@user/set-saved-intervals",
  async (payload, tapi) => {
    try {
      await api.setSetting("savedIntervals", payload);
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.saved_intervals_error"),
        }),
      );
      // Resync with what the server really has
      await tapi.dispatch(checkLogged());
      throw e;
    }
  },
);

export const queueTrack = myAsyncThunk<void, string>(
  "@user/queue-track",
  async (payload, tapi) => {
    try {
      await api.queue(payload);
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: i18n.t("track_options.messages.queued"),
        }),
      );
    } catch (e: any) {
      const reason = e?.response?.data?.reason;
      if (reason === "NO_ACTIVE_DEVICE") {
        tapi.dispatch(
          alertMessage({
            level: "info",
            message: i18n.t("track_options.messages.queue_no_active_device"),
          }),
        );
      } else if (reason === "PREMIUM_REQUIRED") {
        tapi.dispatch(
          alertMessage({
            level: "error",
            message: i18n.t("messages.user.play_premium_required"),
          }),
        );
      } else {
        console.error(e);
        tapi.dispatch(
          alertMessage({
            level: "error",
            message: i18n.t("track_options.messages.queue_error"),
          }),
        );
      }
    }
  },
);

export const playTrack = myAsyncThunk<void, string>(
  "@user/play-track",
  async (payload, tapi) => {
    try {
      await api.play(payload);
    } catch (e: any) {
      const reason = e?.response?.data?.reason;
      if (reason === "NO_ACTIVE_DEVICE") {
        tapi.dispatch(
          alertMessage({
            level: "info",
            message: i18n.t("messages.user.play_no_active_device"),
          }),
        );
      } else if (reason === "PREMIUM_REQUIRED") {
        tapi.dispatch(
          alertMessage({
            level: "error",
            message: i18n.t("messages.user.play_premium_required"),
          }),
        );
      } else {
        console.error(e);
        tapi.dispatch(
          alertMessage({
            level: "error",
            message: i18n.t("messages.user.play_error"),
          }),
        );
      }
    }
  },
);

export const blacklistArtist = myAsyncThunk<void, string>(
  "@user/blacklist-artist",
  async (payload, tapi) => {
    try {
      await api.blacklistArtist(payload);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.blacklist_error"),
        }),
      );
    }
  },
);

export const unblacklistArtist = myAsyncThunk<void, string>(
  "@user/unblacklist-artist",
  async (payload, tapi) => {
    try {
      await api.unblacklistArtist(payload);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.unblacklist_error"),
        }),
      );
    }
  },
);

export const blacklistPlaylist = myAsyncThunk<void, string>(
  "@user/blacklist-playlist",
  async (payload, tapi) => {
    try {
      await api.blacklistPlaylist(payload);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.blacklist_playlist_error"),
        }),
      );
    }
  },
);

export const unblacklistPlaylist = myAsyncThunk<void, string>(
  "@user/unblacklist-playlist",
  async (payload, tapi) => {
    try {
      await api.unblacklistPlaylist(payload);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.user.unblacklist_playlist_error"),
        }),
      );
    }
  },
);

export const setProfilePublic = myAsyncThunk<void, boolean>(
  "@user/set-profile-public",
  async (payload, tapi) => {
    try {
      await api.setSetting("profilePublic", payload);
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("community.settings.error"),
        }),
      );
      throw e;
    }
  },
);
