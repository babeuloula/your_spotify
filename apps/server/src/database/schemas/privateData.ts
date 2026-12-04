import { Schema } from "mongoose";

export interface PrivateData {
  jwtPrivateKey: string;
  /**
   * End of the last long Spotify rate limit (Retry-After), kept across
   * restarts so that the server does not hit Spotify again before it.
   */
  spotifyRateLimitedUntil?: Date;
}

export const PrivateDataSchema = new Schema<PrivateData>({
  jwtPrivateKey: String,
  spotifyRateLimitedUntil: Date,
});
