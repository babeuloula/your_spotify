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
  if (error.status === 401 || error.status === 403) {
    // Authorizations given before a scope was added lack it: Spotify answers
    // 401, or 403 without a specific reason
    let code: SpotifyErrorCode = "SPOTIFY_FORBIDDEN";
    if (reason === "PREMIUM_REQUIRED") {
      code = "SPOTIFY_PREMIUM_REQUIRED";
    } else if (error.status === 401 || !reason || /scope/i.test(error.body)) {
      code = "SPOTIFY_SCOPE_MISSING";
    }
    res.status(403).send({ code, reason });
    return true;
  }
  if (error.status === 404 && reason === "NO_ACTIVE_DEVICE") {
    const code: SpotifyErrorCode = "SPOTIFY_NO_ACTIVE_DEVICE";
    res.status(404).send({ code, reason });
    return true;
  }
  return false;
};
