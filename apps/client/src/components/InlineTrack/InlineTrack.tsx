import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { HTMLTag, Track } from "../../services/types";
import Text, { TextProps } from "../Text/Text";
import s from "./index.module.css";

type InlineTrackProps<T extends HTMLTag> = Omit<TextProps<T>, "children"> & {
  // Missing when the track is not in the database
  track: Pick<Track, "id" | "name"> | null | undefined;
};

export default function InlineTrack<T extends HTMLTag = "div">({
  track,
  ...other
}: InlineTrackProps<T>) {
  const { t } = useTranslation();
  if (!track) {
    return (
      <Text {...other} greyed>
        {t("common.unknown_track")}
      </Text>
    );
  }
  return (
    <Text title={track.name} {...other}>
      <Link to={`/song/${track.id}`} className={s.root}>
        {track.name}
      </Link>
    </Text>
  );
}
