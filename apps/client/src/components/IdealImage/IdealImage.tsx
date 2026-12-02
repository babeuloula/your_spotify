import { getAtLeastImage, getBasePath } from "../../services/tools";
import { HTMLProps, SpotifyImage } from "../../services/types";
import s from "./index.module.css";

interface IdealImageProps extends HTMLProps<"img"> {
  // Missing when the album or artist is not in the database
  images: SpotifyImage[] | null | undefined;
  size: number;
}

export default function IdealImage({
  images,
  size,
  ...other
}: IdealImageProps) {
  return (
    <img
      className={s.image}
      alt="cover"
      src={images ? getAtLeastImage(images, size) : `${getBasePath()}/no_data.png`}
      height={size}
      width={size}
      {...other}
    />
  );
}
