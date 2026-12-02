import { Response } from "express";

import { HttpError, RateLimitedError } from "./queueHttpClient";

export type SpotifyErrorCode =
  | "SPOTIFY_RATE_LIMITED"
  | "SPOTIFY_SCOPE_MISSING"
  | "SPOTIFY_FORBIDDEN"
  | "SPOTIFY_PREMIUM_REQUIRED"
  | "SPOTIFY_NO_ACTIVE_DEVICE";

const getReason = (error: HttpError) => {
  try {
    const body = JSON.parse(error.body);
    const reason = body?.error?.reason;
    return typeof reason === "string" ? reason : undefined;
  } catch {
    return undefined;
  }
};

// Code of a 401/403 answer of Spotify, undefined for any other error.
// Authorizations given before a scope was added lack it: Spotify answers 401,
// or 403 without a specific reason.
export const getForbiddenCode = (
  error: unknown,
): SpotifyErrorCode | undefined => {
  if (
    !(error instanceof HttpError) ||
    (error.status !== 401 && error.status !== 403)
  ) {
    return undefined;
  }
  const reason = getReason(error);
  if (reason === "PREMIUM_REQUIRED") {
    return "SPOTIFY_PREMIUM_REQUIRED";
  }
  if (error.status === 401 || !reason || /scope/i.test(error.body)) {
    return "SPOTIFY_SCOPE_MISSING";
  }
  return "SPOTIFY_FORBIDDEN";
};

// Answers with a code the client understands when Spotify rejected a request
// made on behalf of the logged user. Returns false if the error is not one of
// those, so the caller can rethrow it. Never answers 401: the client would
// log the user out while their session here is still valid.
export const sendSpotifyError = (res: Response, error: unknown) => {
  if (error instanceof RateLimitedError) {
    const code: SpotifyErrorCode = "SPOTIFY_RATE_LIMITED";
    res.status(429).send({
      code,
      retryAfter: Math.ceil(error.retryAfterMs / 1000),
    });
    return true;
  }
  if (!(error instanceof HttpError)) {
    return false;
  }
  const reason = getReason(error);
  const forbiddenCode = getForbiddenCode(error);
  if (forbiddenCode) {
    res.status(403).send({ code: forbiddenCode, reason });
    return true;
  }
  if (error.status === 404 && reason === "NO_ACTIVE_DEVICE") {
    const code: SpotifyErrorCode = "SPOTIFY_NO_ACTIVE_DEVICE";
    res.status(404).send({ code, reason });
    return true;
  }
  return false;
};
