import {
  ImporterState,
  ImporterStateFromType,
  ImporterStateStatus,
  ImporterStateType,
} from "../../tools/importers/types";
import { ImporterStateModel } from "../Models";

export const createImporterState = (
  userId: string,
  state: Omit<ImporterState, "_id" | "user">,
) =>
  ImporterStateModel.create({ user: userId, ...state } as Omit<
    ImporterState,
    "_id" | "user"
  >);

export const setImporterStateStatus = (
  id: string,
  status: ImporterStateStatus,
) => ImporterStateModel.findByIdAndUpdate(id, { status });

export const updateImporterState = (
  id: string,
  update: Partial<
    Pick<
      ImporterState,
      | "status"
      | "autoRetries"
      | "noProgressAttempts"
      | "attemptStartedFrom"
      | "nextRetryAt"
      | "lastError"
    >
  >,
) => ImporterStateModel.findByIdAndUpdate(id, update);

export const getImporterState = <T extends ImporterStateType>(id: string) =>
  ImporterStateModel.findById<ImporterStateFromType<T>>(id);

export const setImporterStateMetadata = <T extends ImporterState["metadata"]>(
  id: string,
  metadata: T,
) =>
  ImporterStateModel.findByIdAndUpdate(
    id,
    { metadata },
    { returnDocument: "after" },
  );

export const setImporterStateCurrent = (id: string, current: number) =>
  ImporterStateModel.findByIdAndUpdate(id, { current });

export const getUserImporterState = async (userId: string) =>
  ImporterStateModel.find({ user: userId }).sort({ createdAt: -1 });

export const getRunningImporterStates = () =>
  ImporterStateModel.find({ status: "progress" });

export const getScheduledImporterStates = () =>
  ImporterStateModel.find({ status: "failure", nextRetryAt: { $ne: null } });
