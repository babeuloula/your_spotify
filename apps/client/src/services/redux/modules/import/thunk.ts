import i18n from "../../../i18n";
import { api } from "../../../apis/api";
import { myAsyncThunk } from "../../tools";
import { alertMessage } from "../message/reducer";
import { selectImportStates } from "./selector";
import { ImporterState } from "./types";

export const getImports = myAsyncThunk<
  ImporterState[] | null,
  boolean | undefined
>("@import/get", async (force, tapi) => {
  if (!force && selectImportStates(tapi.getState())) {
    return null;
  }
  const { data: imports } = await api.getImports();
  return imports;
});

export const startImportPrivacy = myAsyncThunk<
  void,
  { files?: FileList; id?: string; minPlayedSeconds?: number }
>("@import/privacy-start", async ({ files, id, minPlayedSeconds }, tapi) => {
  try {
    if (!id) {
      if (!files) {
        return;
      }
      const filesArray = Array.from(Array(files.length).keys())
        .map((i) => files.item(i))
        .filter((f) => f);
      await api.doImportPrivacy(filesArray as File[], minPlayedSeconds);
    } else {
      await api.retryImport(id);
    }
    tapi.dispatch(getImports(true)).catch(console.error);
    tapi.dispatch(
      alertMessage({
        level: "success",
        message: i18n.t("messages.import.started"),
      }),
    );
  } catch (e: any) {
    if (e?.response?.data?.code === "ALREADY_IMPORTING") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.already_importing"),
        }),
      );
    } else if (e?.response?.data?.code === "IMPORT_INIT_FAILED") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.init_failed"),
        }),
      );
    } else if (e?.response?.data?.code === "NO_IMPORT_FILES") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.no_files"),
        }),
      );
    } else if (e?.response?.data?.code === "INVALID_IMPORT_OPTIONS") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.invalid_options"),
        }),
      );
    }
    console.error(e);
  }
});

export const startImportFullPrivacy = myAsyncThunk<
  void,
  { files?: FileList; id?: string; minPlayedSeconds?: number }
>("@import/full-privacy-start", async ({ files, id, minPlayedSeconds }, tapi) => {
  try {
    if (!id) {
      if (!files) {
        return;
      }
      const filesArray = Array.from(Array(files.length).keys())
        .map((i) => files.item(i))
        .filter((f) => f);
      await api.doImportFullPrivacy(filesArray as File[], minPlayedSeconds);
    } else {
      await api.retryImport(id);
    }
    tapi.dispatch(getImports(true)).catch(console.error);
    tapi.dispatch(
      alertMessage({
        level: "success",
        message: i18n.t("messages.import.started"),
      }),
    );
  } catch (e: any) {
    if (e?.response?.data?.code === "ALREADY_IMPORTING") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.already_importing"),
        }),
      );
    } else if (e?.response?.data?.code === "IMPORT_INIT_FAILED") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.init_failed"),
        }),
      );
    } else if (e?.response?.data?.code === "NO_IMPORT_FILES") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.no_files"),
        }),
      );
    } else if (e?.response?.data?.code === "INVALID_IMPORT_OPTIONS") {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.invalid_options"),
        }),
      );
    }
    console.error(e);
  }
});

export const cleanupImport = myAsyncThunk<void, string>(
  "@import/cleanup",
  async (id, tapi) => {
    try {
      await api.cleanupImport(id);
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: i18n.t("messages.import.cleaned_up"),
        }),
      );
      tapi.dispatch(getImports(true)).catch(console.error);
    } catch {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.cleanup_error"),
        }),
      );
    }
  },
);

export const cancelImportAutoRetry = myAsyncThunk<void, string>(
  "@import/cancel-auto-retry",
  async (id, tapi) => {
    try {
      await api.cancelImportAutoRetry(id);
      tapi.dispatch(
        alertMessage({
          level: "success",
          message: i18n.t("messages.import.auto_retry_cancelled"),
        }),
      );
    } catch {
      tapi.dispatch(
        alertMessage({
          level: "error",
          message: i18n.t("messages.import.auto_retry_cancel_error"),
        }),
      );
    }
    tapi.dispatch(getImports(true)).catch(console.error);
  },
);
