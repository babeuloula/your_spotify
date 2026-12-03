import { useTranslation } from "react-i18next";
import { durationParts, formatNumber } from "../../services/format";

interface DurationProps {
  ms: number;
}

/** Duration of a key figure: "63 h 12 min", units at 40 % of the size */
export default function Duration({ ms }: DurationProps) {
  const { t } = useTranslation();
  const { hours, minutes } = durationParts(ms);
  if (hours === 0) {
    return (
      <>
        {minutes}
        <span className="u">{t("format.unit_minutes")}</span>
      </>
    );
  }
  return (
    <>
      {formatNumber(hours)}
      <span className="u">{t("format.unit_hours")}</span>{" "}
      {String(minutes).padStart(2, "0")}
      <span className="u">{t("format.unit_minutes")}</span>
    </>
  );
}
