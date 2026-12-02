import i18n from "../../../i18n";
import { api } from "../../../apis/api";
import { GlobalPreferences } from "../../../types";
import { myAsyncThunk } from "../../tools";
import { alertMessage } from "../message/reducer";
import { checkLogged } from "../user/thunk";
import { User } from "../user/types";

export const getVersion = myAsyncThunk<
  { update: boolean; version: string },
  void
>("@settings/version", async () => {
  try {
    const version = await api.version();
    return version.data;
  } catch (e) {
    console.error(e);
    throw e;
  }
});

export const getSettings = myAsyncThunk<GlobalPreferences | null, void>(
  "@settings/get",
  async (_, tapi) => {
    try {
      const result = await api.globalPreferences();
      return result.data;
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.settings.server_unreachable"),
        }),
      );
    }
    return null;
  },
);

export const changeRegistrations = myAsyncThunk<
  GlobalPreferences | null,
  boolean
>("@settings/change-registrations", async (newStatus, tapi) => {
  try {
    const result = await api.setGlobalPreferences({
      allowRegistrations: newStatus,
    });
    tapi.dispatch(
      alertMessage({
        level: "success",
        message: newStatus
          ? i18n.t("messages.settings.registrations_enabled")
          : i18n.t("messages.settings.registrations_disabled"),
      }),
    );
    return result.data;
  } catch (e) {
    console.error(e);
    tapi.dispatch(
      alertMessage({
        level: "error",
        message: newStatus
          ? i18n.t("messages.settings.registrations_enable_error")
          : i18n.t("messages.settings.registrations_disable_error"),
      }),
    );
    throw e;
  }
});

export const enableAffinity = myAsyncThunk<GlobalPreferences | null, boolean>(
  "@settings/enable-affinity",
  async (newStatus, tapi) => {
    try {
      const result = await api.setGlobalPreferences({
        allowAffinity: newStatus,
      });
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: newStatus
            ? i18n.t("messages.settings.affinity_enabled")
            : i18n.t("messages.settings.affinity_disabled"),
        }),
      );
      return result.data;
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: newStatus
            ? i18n.t("messages.settings.affinity_enable_error")
            : i18n.t("messages.settings.affinity_disable_error"),
        }),
      );
      throw e;
    }
  },
);

export const changeTimezone = myAsyncThunk<void, User["settings"]["timezone"]>(
  "@settings/change-timezone",
  async (newTimezone, tapi) => {
    try {
      await api.setSetting("timezone", newTimezone);
      await tapi.dispatch(checkLogged());
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: i18n.t("messages.settings.timezone_updated", {
            timezone:
              newTimezone ?? i18n.t("messages.settings.backend_timezone"),
          }),
        }),
      );
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.settings.timezone_error", {
            timezone:
              newTimezone ?? i18n.t("messages.settings.backend_timezone"),
          }),
        }),
      );
      throw e;
    }
  },
);

export const changeDateFormat = myAsyncThunk<
  void,
  User["settings"]["dateFormat"]
>("@settings/change-date-format", async (newDateFormat, tapi) => {
  try {
    await api.setSetting("dateFormat", newDateFormat);
    await tapi.dispatch(checkLogged());
    tapi.dispatch(
      alertMessage({
        level: "success",
        message: i18n.t("messages.settings.date_format_updated", {
          format: newDateFormat,
        }),
      }),
    );
  } catch (e) {
    console.error(e);
    tapi.dispatch(
      alertMessage({
        level: "error",
        message: i18n.t("messages.settings.date_format_error", {
          format: newDateFormat,
        }),
      }),
    );
    throw e;
  }
});

export const changeStatUnit = myAsyncThunk<
  void,
  User["settings"]["metricUsed"]
>("@settings/change-stat-measurement", async (newStatMeasurement, tapi) => {
  try {
    await api.setSetting("metricUsed", newStatMeasurement);
    await tapi.dispatch(checkLogged());
    tapi.dispatch(
      alertMessage({
        level: "success",
        message: i18n.t("messages.settings.stat_measurement_updated", {
          measurement: newStatMeasurement,
        }),
      }),
    );
  } catch (e) {
    console.error(e);
    tapi.dispatch(
      alertMessage({
        level: "error",
        message: i18n.t("messages.settings.stat_measurement_error", {
          measurement: newStatMeasurement,
        }),
      }),
    );
    throw e;
  }
});

export const changeLanguage = myAsyncThunk<void, string>(
  "@settings/change-language",
  async (newLanguage, tapi) => {
    try {
      await api.setSetting("language", newLanguage);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("settings.language.error"),
        }),
      );
      throw e;
    }
  },
);

export const changeCountFeaturedArtists = myAsyncThunk<void, boolean>(
  "@settings/change-count-featured-artists",
  async (value, tapi) => {
    try {
      await api.setSetting("countFeaturedArtists", value);
      await tapi.dispatch(checkLogged());
    } catch (e) {
      console.error(e);
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.settings.count_featured_artists_error"),
        }),
      );
      throw e;
    }
  },
);
