import { IconButton, Tooltip } from "@mui/material";
import { Block } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { formatListeningDuration } from "../../../../services/stats";
import Text from "../../../../components/Text";
import IdealImage from "../../../../components/IdealImage";
import PlaylistName from "../../../../components/PlaylistName";
import { useIsGuest, useMobile } from "../../../../services/hooks/hooks";
import { ColumnDescription, GridRowWrapper } from "../../../../components/Grid";
import { PlaylistInfo } from "../../../../services/types";
import s from "./index.module.css";
import { usePlaylistGrid } from "./PlaylistGrid";

interface PlaylistProps {
  playlistId: string;
  playlist?: PlaylistInfo;
  count: number;
  totalCount: number;
  duration: number;
  totalDuration: number;
  rank: number;
  onBlacklist: () => void;
}

export default function Playlist({
  playlistId,
  playlist,
  duration,
  totalDuration,
  count,
  totalCount,
  rank,
  onBlacklist,
}: PlaylistProps) {
  const { t } = useTranslation();
  const [isMobile, , isDesktop] = useMobile();
  const isGuest = useIsGuest();
  const playlistGrid = usePlaylistGrid();

  const columns: ColumnDescription[] = [
    {
      ...playlistGrid.rank,
      node: (
        <Text size="normal" element="strong">
          #{rank}
        </Text>
      ),
    },
    {
      ...playlistGrid.cover,
      node: (
        <IdealImage
          className={s.cover}
          images={playlist?.images?.length ? playlist.images : null}
          alt={t("playlists.cover_alt")}
          size={48}
          width={48}
          height={48}
        />
      ),
    },
    {
      ...playlistGrid.title,
      node: (
        <PlaylistName
          className="otext"
          playlistId={playlistId}
          playlist={playlist}
        />
      ),
    },
    {
      ...playlistGrid.count,
      node: (
        <Text size="normal" className={isMobile ? "right" : undefined}>
          {count}
          {!isMobile && (
            <>
              {" "}
              <Text size="normal">
                ({Math.floor((count / totalCount) * 10000) / 100}%)
              </Text>
            </>
          )}
        </Text>
      ),
    },
    {
      ...playlistGrid.total,
      node: !isMobile && (
        <Text size="normal" className="center">
          {formatListeningDuration(duration)}
          {isDesktop && (
            <>
              {" "}
              <Text size="normal">
                ({Math.floor((duration / totalDuration) * 10000) / 100}%)
              </Text>
            </>
          )}
        </Text>
      ),
    },
    {
      ...playlistGrid.options,
      node: !isGuest && (
        <Tooltip title={t("playlists.blacklist.action")}>
          <IconButton
            size="small"
            aria-label={t("playlists.blacklist.action")}
            onClick={onBlacklist}>
            <Block fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return <GridRowWrapper className={s.row} columns={columns} />;
}
