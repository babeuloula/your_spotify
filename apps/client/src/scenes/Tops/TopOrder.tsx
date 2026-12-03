import { useSearchParams } from "react-router-dom";
import { TopOrder } from "../../services/apis/api";

// The order is kept in the page URL (?order=asc) so it survives reloads and
// is part of shared links. "desc" is the default and is not written.
export function useTopOrder() {
  const [query, setQuery] = useSearchParams();
  const order: TopOrder = query.get("order") === "asc" ? "asc" : "desc";

  const setOrder = (newOrder: TopOrder) => {
    setQuery(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (newOrder === "asc") {
          next.set("order", "asc");
        } else {
          next.delete("order");
        }
        return next;
      },
      { replace: true },
    );
  };

  return [order, setOrder] as const;
}
