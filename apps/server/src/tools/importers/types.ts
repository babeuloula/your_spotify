import { Types } from "mongoose";

// Plays shorter than this are skipped by the importers, unless the import
// was started with another value
export const DEFAULT_MIN_PLAYED_SECONDS = 30;
export const MAX_MIN_PLAYED_SECONDS = 600;

export interface ImporterOptions {
  minPlayedSeconds: number;
}
import { ImportErrorCode } from "./retryPolicy";

export interface HistoryImporter<T extends ImporterStateType> {
  init: (
    existingState: ImporterStateFromType<T> | null,
    requiredData: ImporterStateFromType<T>["metadata"],
    options: ImporterOptions,
  ) => Promise<{ total: number } | null>;
  run: (id: string) => Promise<boolean>;
  cleanup: (
    requiredData: ImporterStateFromType<T>["metadata"],
  ) => Promise<void>;
}

export type ImporterStateStatus =
  | "progress"
  | "success"
  | "failure"
  | "failure-removed";

export interface BaseImporterState {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  type: string;
  current: number;
  total: number;
  status: ImporterStateStatus;
  // Missing on imports started before it was configurable (30 s)
  minPlayedSeconds?: number;
  /** Automatic retries already done after transient failures */
  autoRetries?: number;
  /** Failed attempts in a row that did not import anything new */
  noProgressAttempts?: number;
  /** `current` when the last attempt started, to measure its progress */
  attemptStartedFrom?: number;
  /** Set while an automatic retry is scheduled */
  nextRetryAt?: Date | null;
  lastError?: ImportErrorCode | null;
}
export interface PrivacyImporterState extends BaseImporterState {
  type: "privacy";
  metadata: string[];
}

export interface FullPrivacyImporterState extends BaseImporterState {
  type: "full-privacy";
  metadata: string[];
}

export type ImporterState = PrivacyImporterState | FullPrivacyImporterState;
export type ImporterStateType = ImporterState["type"];

export type ImporterStateFromType<T extends ImporterStateType> = Extract<
  ImporterState,
  { type: T }
>;
