import { commonUnits } from "../../../../components/Grid/commonUnits";
import { useMobile } from "../../../../services/hooks/hooks";

export function useGenreGrid() {
  const [isMobile] = useMobile();

  return {
    rank: { unit: commonUnits.rank, key: "rank" },
    title: { unit: commonUnits.secondaryTitle, key: "title" },
    artists: { unit: commonUnits.mainTitle, key: "artists" },
    count: { unit: commonUnits.percentage(isMobile), key: "count" },
    total: { unit: commonUnits.percentage(isMobile), key: "total" },
  } as const;
}
