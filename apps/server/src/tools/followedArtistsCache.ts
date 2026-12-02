// Short in-memory cache of the artists followed by each user, so that
// browsing the tops does not ask Spotify again for the same artists.

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES_PER_USER = 2000;

interface Entry {
  followed: boolean;
  expiresAt: number;
}

const cache = new Map<string, Map<string, Entry>>();

function prune(userCache: Map<string, Entry>, now: number) {
  for (const [id, entry] of userCache) {
    if (entry.expiresAt < now) {
      userCache.delete(id);
    }
  }
  // A Map keeps the insertion order: drop the oldest entries first
  for (const id of userCache.keys()) {
    if (userCache.size <= MAX_ENTRIES_PER_USER) {
      break;
    }
    userCache.delete(id);
  }
}

// Returns the ids, among the given ones, of the artists the user follows.
// Only the ids that are not cached are given to fetchFollowed.
export async function getFollowedArtists(
  userId: string,
  ids: string[],
  fetchFollowed: (ids: string[]) => Promise<boolean[]>,
) {
  const now = Date.now();
  let userCache = cache.get(userId);
  if (!userCache) {
    userCache = new Map();
    cache.set(userId, userCache);
  }

  const missing = ids.filter((id) => {
    const entry = userCache.get(id);
    return !entry || entry.expiresAt < now;
  });
  if (missing.length > 0) {
    const followed = await fetchFollowed(missing);
    const expiresAt = Date.now() + TTL_MS;
    missing.forEach((id, i) => {
      userCache.delete(id);
      userCache.set(id, { followed: followed[i] === true, expiresAt });
    });
    prune(userCache, now);
  }

  return ids.filter((id) => userCache.get(id)?.followed === true);
}
