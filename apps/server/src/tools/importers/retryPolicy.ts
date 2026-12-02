import { HttpError } from "../apis/queueHttpClient";
import { SpotifyReauthRequiredError } from "../errors/Spotify";

// Only codes are stored (and sent to the client), never the error messages:
// those may contain response bodies, urls or tokens.
export const TRANSIENT_IMPORT_ERRORS = [
  "rate_limited",
  "spotify_unavailable",
  "timeout",
  "network",
  "database",
  "interrupted",
] as const;

export const PERMANENT_IMPORT_ERRORS = [
  "files_unavailable",
  "spotify_auth",
  "spotify_error",
  "unknown",
] as const;

export type ImportErrorCode =
  | (typeof TRANSIENT_IMPORT_ERRORS)[number]
  | (typeof PERMANENT_IMPORT_ERRORS)[number];

export interface ImportErrorClassification {
  code: ImportErrorCode;
  transient: boolean;
}

/** Automatic retries of a failed import, on top of the first attempt */
export const MAX_AUTO_RETRIES = 5;
/** Automatic retries stop after this many attempts in a row without progress */
export const MAX_NO_PROGRESS_ATTEMPTS = 2;
const BASE_RETRY_DELAY_MS = 60 * 1000;
const MAX_RETRY_DELAY_MS = 30 * 60 * 1000;
/** Margin kept after the end of a Spotify rate limit before retrying */
const RATE_LIMIT_MARGIN_MS = 5 * 1000;

const NETWORK_ERROR_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EPIPE",
]);

const DATABASE_ERROR_NAMES = new Set([
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoServerSelectionError",
  "MongoNotConnectedError",
  "MongoTopologyClosedError",
  "MongooseServerSelectionError",
  "PoolClearedError",
  "PoolClosedError",
]);

const transient = (code: ImportErrorCode) => ({ code, transient: true });
const permanent = (code: ImportErrorCode) => ({ code, transient: false });

function classifyOne(e: unknown): ImportErrorClassification | null {
  if (e instanceof SpotifyReauthRequiredError) {
    return permanent("spotify_auth");
  }
  if (e instanceof HttpError) {
    if (e.status === 429) {
      return transient("rate_limited");
    }
    if (e.status >= 500) {
      return transient("spotify_unavailable");
    }
    if (e.status === 401 || e.status === 403) {
      return permanent("spotify_auth");
    }
    return permanent("spotify_error");
  }
  if (!(e instanceof Error)) {
    return null;
  }
  if (e.name === "TimeoutError" || e.name === "AbortError") {
    return transient("timeout");
  }
  if (DATABASE_ERROR_NAMES.has(e.name)) {
    return transient("database");
  }
  const { code } = e as { code?: unknown };
  if (typeof code === "string") {
    if (NETWORK_ERROR_CODES.has(code) || code.startsWith("UND_ERR_")) {
      return transient("network");
    }
  }
  return null;
}

export function classifyImportError(e: unknown): ImportErrorClassification {
  // fetch wraps network failures in a TypeError("fetch failed") whose cause
  // holds the real error
  let current: unknown = e;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    const classification = classifyOne(current);
    if (classification) {
      return classification;
    }
    if (
      current instanceof TypeError &&
      current.message === "fetch failed"
    ) {
      return transient("network");
    }
    current = current instanceof Error ? current.cause : undefined;
  }
  return permanent("unknown");
}

/** Delay before the next automatic retry (exponential, capped) */
export function getRetryDelayMs(
  autoRetriesDone: number,
  rateLimitRemainingMs: number,
) {
  const backoff = Math.min(
    BASE_RETRY_DELAY_MS * 2 ** autoRetriesDone,
    MAX_RETRY_DELAY_MS,
  );
  // No use retrying while Spotify still rate limits us
  return Math.max(
    backoff,
    rateLimitRemainingMs > 0 ? rateLimitRemainingMs + RATE_LIMIT_MARGIN_MS : 0,
  );
}

export interface RetryDecisionInput {
  classification: ImportErrorClassification;
  /** Automatic retries already done */
  autoRetries: number;
  /** Failed attempts in a row without progress, the one that failed included */
  noProgressAttempts: number;
}

export function shouldAutoRetry({
  classification,
  autoRetries,
  noProgressAttempts,
}: RetryDecisionInput) {
  return (
    classification.transient &&
    autoRetries < MAX_AUTO_RETRIES &&
    noProgressAttempts < MAX_NO_PROGRESS_ATTEMPTS
  );
}
