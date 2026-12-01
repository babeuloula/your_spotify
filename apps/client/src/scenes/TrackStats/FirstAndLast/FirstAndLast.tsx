import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { DateFormatter } from "../../../services/date";
import s from "./index.module.css";

interface FirstAndLastProps {
  firstDate: Date;
  lastDate: Date;
}

export default function FirstAndLast({
  firstDate,
  lastDate,
}: FirstAndLastProps) {
  const { t } = useTranslation();
  return (
    <TitleCard title={t("track.first_and_last.title")}>
      {firstDate.getTime() !== lastDate.getTime() && (
        <div className={s.item}>
          <div className={s.stat}>
            <Text size="normal">
              <Text element="strong" size="normal">
                {t("track.first_and_last.last_listened")}
              </Text>{" "}
              {t("track.first_and_last.on", {
                date: DateFormatter.listenedAt(lastDate),
              })}
            </Text>
          </div>
        </div>
      )}
      <div className={s.item}>
        <div className={s.stat}>
          <Text size="normal">
            <Text element="strong" size="normal">
              {t("track.first_and_last.first_listened")}
            </Text>{" "}
            {t("track.first_and_last.on", {
              date: DateFormatter.listenedAt(firstDate),
            })}
          </Text>
        </div>
      </div>
    </TitleCard>
  );
}
