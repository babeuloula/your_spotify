import { HowToReg } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";

interface FollowedArtistIconProps {
  className?: string;
}

// Shown next to an artist the logged user follows on Spotify
export default function FollowedArtistIcon({
  className,
}: FollowedArtistIconProps) {
  const { t } = useTranslation();
  const label = t("followed_artist.tooltip");

  return (
    <Tooltip title={label}>
      <HowToReg
        className={className}
        color="primary"
        fontSize="small"
        aria-label={label}
        sx={{ flexShrink: 0, verticalAlign: "middle" }}
      />
    </Tooltip>
  );
}
