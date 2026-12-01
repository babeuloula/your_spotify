import { Schema } from "mongoose";

import { SpotifyImage } from "./types";

export interface Artist {
  external_urls: any;
  genres: string[];
  href: string;
  id: string;
  images: SpotifyImage[];
  name: string;
  searchName?: string;
  type: string;
  uri: string;
}
export type SpotifyArtist = Omit<Artist, "searchName">;

export const ArtistSchema = new Schema<Artist>(
  {
    external_urls: Object,
    genres: [String],
    href: String,
    id: { type: String, unique: true },
    images: [Object],
    name: String,
    // Lowercase name without accents nor special characters, used by the
    // search (see tools/search.ts). Not sent to the client.
    searchName: { type: String, index: true, select: false },
    type: String,
    uri: String,
  },
  { toJSON: { virtuals: true }, toObject: { virtuals: true } },
);
