import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Album, HTMLTag } from "../../services/types";
import Text from "../Text";
import { TextProps } from "../Text/Text";
import s from "./index.module.css";

type InlineAlbumProps<T extends HTMLTag> = Omit<TextProps<T>, "children"> & {
  // Missing when the album is not in the database
  album: Album | null | undefined;
};

export default function InlineAlbum<T extends HTMLTag = "div">({
  album,
  ...other
}: InlineAlbumProps<T>) {
  const { t } = useTranslation();
  if (!album) {
    return (
      <Text {...other} greyed>
        {t("common.unknown_album")}
      </Text>
    );
  }
  return (
    <Text {...other} title={album.name}>
      <Link to={`/album/${album.id}`} className={s.root}>
        {album.name}
      </Link>
    </Text>
  );
}
