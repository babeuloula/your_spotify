import { useEffect, useMemo, useState } from "react";
import { api } from "../apis/api";
import { isSpotifyScopeMissing, useSpotifyScopeHint } from "../spotifyScopes";
import { useIsGuest } from "./hooks";

const TTL_MS = 10 * 60 * 1000;
const MAX_IDS_PER_REQUEST = 100;

// Shared between the pages for the whole session
const known = new Map<string, { followed: boolean; expiresAt: number }>();
// Set when Spotify refuses to tell (authorization without the permission):
// the feature is then hidden until the next reload
let unavailable = false;

const toFetch = (ids: string[]) => {
  const now = Date.now();
  return [...new Set(ids)].filter((id) => {
    const entry = known.get(id);
    return !entry || entry.expiresAt < now;
  });
};

// Ids, among the given ones, of the artists the logged user follows on
// Spotify. Always empty for guests and when viewing another user's stats.
export function useFollowedArtists(ids: string[]) {
  const isGuest = useIsGuest();
  const showScopeHint = useSpotifyScopeHint();
  const [version, setVersion] = useState(0);
  const key = ids.join(",");

  useEffect(() => {
    if (isGuest || unavailable || !key) {
      return;
    }
    const missing = toFetch(key.split(","));
    if (missing.length === 0) {
      return;
    }

    let cancelled = false;
    const load = async () => {
      for (let i = 0; i < missing.length; i += MAX_IDS_PER_REQUEST) {
        const chunk = missing.slice(i, i + MAX_IDS_PER_REQUEST);
        try {
          const { data } = await api.followedArtists(chunk);
          const followed = new Set(data.followed);
          const expiresAt = Date.now() + TTL_MS;
          chunk.forEach((id) =>
            known.set(id, { followed: followed.has(id), expiresAt }),
          );
        } catch (e: any) {
          if (e?.response?.status === 403) {
            unavailable = true;
            if (isSpotifyScopeMissing(e)) {
              showScopeHint();
            }
          }
          // Otherwise (rate limit, Spotify down...) show nothing, it will be
          // tried again on the next page
          break;
        }
      }
      if (!cancelled) {
        setVersion((v) => v + 1);
      }
    };
    load().catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [isGuest, key, showScopeHint]);

  return useMemo(() => {
    // Recomputed when new data was loaded
    void version;
    if (isGuest || !key) {
      return new Set<string>();
    }
    return new Set(key.split(",").filter((id) => known.get(id)?.followed));
  }, [isGuest, key, version]);
}
