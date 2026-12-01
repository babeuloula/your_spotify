import { removeDiacritics } from "./misc";

/**
 * Folds a name into the form used for searching: lowercase, without accents
 * or diacritics, and with every character that is not a letter or a digit
 * removed (spaces included), so that "Beyoncé" -> "beyonce",
 * "AC/DC" -> "acdc" and "Sigur Rós" -> "sigurros".
 */
export function normalizeForSearch(str: string) {
  // ß is folded to "ss" first, removeDiacritics would turn it into "s"
  return removeDiacritics(str.replace(/ß/g, "ss"))
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Mongo filter matching documents whose name contains the query, ignoring
 * case, accents and special characters (through the stored `searchName`),
 * or whose raw name contains the query as typed (case insensitive). The
 * latter covers names made only of special characters (e.g. "!!!") and
 * documents that are not normalized yet.
 */
export function searchNameFilter(query: string) {
  const conditions: Record<string, unknown>[] = [
    { name: { $regex: escapeRegex(query.trim()), $options: "i" } },
  ];
  const normalized = normalizeForSearch(query);
  if (normalized.length > 0) {
    conditions.push({ searchName: { $regex: escapeRegex(normalized) } });
  }
  return { $or: conditions };
}

/**
 * Puts exact matches first, then names starting with the query, then the
 * other matches, shorter names first within each group.
 */
export function sortBySearchRelevance<T extends { name: string }>(
  items: T[],
  query: string,
) {
  const normalized = normalizeForSearch(query);
  const rank = (name: string) => {
    const folded = normalizeForSearch(name);
    if (!normalized || !folded.includes(normalized)) {
      return 3;
    }
    if (folded === normalized) {
      return 0;
    }
    return folded.startsWith(normalized) ? 1 : 2;
  };
  return items
    .map((item) => ({ item, name: item.name ?? "" }))
    .map((entry) => ({ ...entry, rank: rank(entry.name) }))
    .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length)
    .map(({ item }) => item);
}
