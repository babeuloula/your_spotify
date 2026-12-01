import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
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

interface TopOrderToggleProps {
  value: TopOrder;
  onChange: (order: TopOrder) => void;
}

export function TopOrderToggle({ value, onChange }: TopOrderToggleProps) {
  const { t } = useTranslation();

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      aria-label={t("tops.order.label")}
      onChange={(_, newOrder: TopOrder | null) => {
        if (newOrder) {
          onChange(newOrder);
        }
      }}>
      <ToggleButton value="desc">{t("tops.order.desc")}</ToggleButton>
      <ToggleButton value="asc">{t("tops.order.asc")}</ToggleButton>
    </ToggleButtonGroup>
  );
}
