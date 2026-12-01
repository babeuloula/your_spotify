import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { getBasePath } from "../../services/tools";
import s from "./index.module.css";

interface SpotifyAttributionProps {
  className?: string;
}

// "Content provided by Spotify" mention, required wherever Spotify metadata
// or artwork is displayed (Spotify Developer Terms / Design Guidelines).
export function SpotifyAttribution({ className }: SpotifyAttributionProps) {
  const { t } = useTranslation();

  return (
    <a
      className={clsx(s.attribution, className)}
      href="https://www.spotify.com"
      target="_blank"
      rel="noopener noreferrer">
      <img className={s.attributionicon} src={`${getBasePath()}/spotify.png`} alt="" />
      <span>{t("spotify_attribution.provided_by")}</span>
    </a>
  );
}
