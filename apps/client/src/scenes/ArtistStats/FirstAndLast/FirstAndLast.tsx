import { useTranslation } from "react-i18next";
import { ReactNode } from "react";
import { SpotifyImage } from "../../../services/types";
import TitleCard from "../../../components/TitleCard";
import IdealImage from "../../../components/IdealImage";
import ImageTwoLines from "../../../components/ImageTwoLines";
import { DateFormatter } from "../../../services/date";
import s from "./index.module.css";

interface FirstAndLastProps {
  firstImages: SpotifyImage[] | undefined;
  lastImages: SpotifyImage[] | undefined;
  firstDate: Date;
  lastDate: Date;
  firstElement: ReactNode;
  lastElement: ReactNode;
}

export default function FirstAndLast({
  firstDate,
  lastDate,
  firstImages,
  lastImages,
  firstElement,
  lastElement,
}: FirstAndLastProps) {
  const { t } = useTranslation();
  return (
    <TitleCard title={t("artist.first_and_last.title")}>
      <div className={s.item}>
        <ImageTwoLines
          image={
            <IdealImage
              className={s.cover}
              images={lastImages}
              size={48}
              alt={t("artist.album_cover")}
            />
          }
          first={lastElement}
          second={t("artist.first_and_last.last_listened_on", {
            date: DateFormatter.listenedAt(new Date(lastDate)),
          })}
        />
      </div>
      <div className={s.item}>
        <ImageTwoLines
          image={
            <IdealImage
              className={s.cover}
              images={firstImages}
              size={48}
              alt={t("artist.first_and_last.cover")}
            />
          }
          first={firstElement}
          second={t("artist.first_and_last.first_listened_on", {
            date: DateFormatter.listenedAt(new Date(firstDate)),
          })}
        />
      </div>
    </TitleCard>
  );
}
