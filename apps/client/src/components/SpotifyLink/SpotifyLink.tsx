import { Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";
import { getBasePath } from "../../services/tools";
import s from "./index.module.css";

interface SpotifyLinkProps {
  type: "track" | "album" | "artist";
  id: string;
}

// Links an item back to Spotify, with the Spotify icon left unaltered,
// as required by the Spotify Developer Terms / Design Guidelines.
export default function SpotifyLink({ type, id }: SpotifyLinkProps) {
  const { t } = useTranslation();
  const label = t("spotify_attribution.open_in_spotify");

  return (
    <Tooltip title={label}>
      <a
        className={s.root}
        href={`https://open.spotify.com/${type}/${encodeURIComponent(id)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}>
        <img className={s.icon} src={`${getBasePath()}/spotify.png`} alt="Spotify" />
      </a>
    </Tooltip>
  );
}
