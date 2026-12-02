import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Artist, HTMLTag } from "../../services/types";
import Text from "../Text";
import { TextProps } from "../Text/Text";
import s from "./index.module.css";

type InlineArtistProps<T extends HTMLTag> = Omit<TextProps<T>, "children"> & {
  // Missing when the artist is not in the database
  artist: Artist | null | undefined;
};

export default function InlineArtist<T extends HTMLTag = "div">({
  artist,
  ...other
}: InlineArtistProps<T>) {
  const { t } = useTranslation();
  if (!artist) {
    return (
      <Text {...other} greyed>
        {t("common.unknown_artist")}
      </Text>
    );
  }
  return (
    <Text title={artist.name} {...other}>
      <Link to={`/artist/${artist.id}`} className={s.root}>
        {artist.name}
      </Link>
    </Text>
  );
}
