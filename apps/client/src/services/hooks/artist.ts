import { useState, useEffect } from "react";
import { api } from "../apis/api";
import { Album, Artist } from "../types";

// Loads the given items once per distinct set of ids. The set counts as loaded
// as soon as the request ends, even if some ids are missing from the database
// or the request failed: waiting for every id to be present used to never end
// and to send the same request in a loop (upstream #429).
function useLoadByIds<T extends { id: string }>(
  ids: string[],
  fetchItems: (ids: string[]) => Promise<{ data: T[] }>,
) {
  const key = [...new Set(ids)].sort().join(",");
  const [state, setState] = useState<{
    key: string;
    items: Record<string, T>;
  }>({ key: "", items: {} });

  useEffect(() => {
    if (key === "") {
      return undefined;
    }
    let cancelled = false;
    async function fetchAll() {
      let data: T[] = [];
      try {
        ({ data } = await fetchItems(key.split(",")));
      } catch (e) {
        console.error(e);
      }
      if (cancelled) {
        return;
      }
      setState({
        key,
        items: data.reduce<Record<string, T>>((acc, curr) => {
          acc[curr.id] = curr;
          return acc;
        }, {}),
      });
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [key, fetchItems]);

  return { items: state.items, loaded: key === "" || state.key === key };
}

export function useLoadArtists(ids: string[]) {
  const { items, loaded } = useLoadByIds<Artist>(ids, api.getArtists);
  return { artists: items, loaded };
}

export function useLoadAlbums(ids: string[]) {
  const { items, loaded } = useLoadByIds<Album>(ids, api.getAlbums);
  return { albums: items, loaded };
}
