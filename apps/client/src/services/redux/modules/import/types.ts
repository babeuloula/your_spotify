export type ImporterStateStatus =
  | "progress"
  | "success"
  | "failure"
  | "failure-removed";

export enum ImporterStateType {
  privacy = "privacy",
  fullPrivacy = "full-privacy",
}

export type ImportErrorCode =
  | "rate_limited"
  | "spotify_unavailable"
  | "timeout"
  | "network"
  | "database"
  | "interrupted"
  | "files_unavailable"
  | "spotify_auth"
  | "spotify_error"
  | "unknown";

export interface BaseImporterState {
  _id: string;
  createdAt: string;
  user: string;
  type: string;
  current: number;
  total: number;
  status: ImporterStateStatus;
  minPlayedSeconds?: number;
  autoRetries?: number;
  maxAutoRetries?: number;
  /** Set while an automatic retry is scheduled */
  nextRetryAt?: string | null;
  lastError?: ImportErrorCode | null;
}

export interface PrivacyImporterState extends BaseImporterState {
  type: ImporterStateType.privacy;
  metadata: string[];
}

export interface FullPrivacyImporterState extends BaseImporterState {
  type: ImporterStateType.fullPrivacy;
  metadata: string[];
}

export type ImporterState = PrivacyImporterState;
