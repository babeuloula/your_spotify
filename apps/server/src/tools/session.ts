import { Request, Response } from "express";
import { decode, sign } from "jsonwebtoken";

import { getWithDefault } from "./env";

export const SESSION_COOKIE_NAME = "token";

/**
 * Lifetime of a session, renewed while the app is used (see
 * `renewSessionIfNeeded`). Logging in needs Spotify, which can rate limit the
 * server for hours: a long session keeps the app usable meanwhile.
 */
const DEFAULT_SESSION_VALIDITY = "30d";

export interface SessionPayload {
  userId: string;
  iat?: number;
  exp?: number;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  userId: string,
  jwtPrivateKey: string,
) {
  const token = sign({ userId }, jwtPrivateKey, {
    expiresIn: getWithDefault(
      "COOKIE_VALIDITY_MS",
      DEFAULT_SESSION_VALIDITY,
    ) as `${number}`,
  });
  const { exp } = decode(token) as SessionPayload;
  res.cookie(SESSION_COOKIE_NAME, token, {
    sameSite: "strict",
    httpOnly: true,
    secure: req.secure,
    // Persistent cookie: the session survives closing the browser
    ...(exp ? { maxAge: Math.max(0, exp * 1000 - Date.now()) } : {}),
  });
}

/**
 * Sliding session: once half of the session lifetime has elapsed, a new token
 * is issued, so a session only expires after a full lifetime without visit.
 */
export function renewSessionIfNeeded(
  req: Request,
  res: Response | undefined,
  session: SessionPayload,
  jwtPrivateKey: string,
) {
  if (!res || res.headersSent || !session.iat || !session.exp) {
    return;
  }
  const nowSeconds = Date.now() / 1000;
  const halfLife = (session.exp - session.iat) / 2;
  if (session.exp - nowSeconds < halfLife) {
    setSessionCookie(req, res, session.userId, jwtPrivateKey);
  }
}
