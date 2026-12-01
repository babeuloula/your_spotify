import { Popover } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { VirtualElement } from "../../RightClickable/RightClickable";
import { setPlaylistContext } from "../../../services/redux/modules/playlist/reducer";
import { MenuItem } from "../../ui/MenuItem/MenuItem";
import { MenuTitle } from "../../MenuTitle/MenuTitle";

interface TrackSelectionPopupProps {
  anchor: VirtualElement | undefined;
  onClose: () => void;
  songIds: string[];
  // Number of selected plays, the delete entry is only shown when given
  playCount?: number;
  onDelete?: () => void;
}

export function TrackSelectionPopup({
  anchor,
  onClose,
  songIds,
  playCount,
  onDelete,
}: TrackSelectionPopupProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const handlePlaylist = () => {
    onClose();
    dispatch(setPlaylistContext({ type: "specific", songIds }));
  };

  const handleDelete = () => {
    onClose();
    onDelete?.();
  };

  return (
    <Popover
      open={Boolean(anchor)}
      onClose={onClose}
      anchorEl={anchor ? { ...anchor, nodeType: 1 } : undefined}
      // PaperProps={{ className: s.root }}
      transformOrigin={{ horizontal: "left", vertical: "top" }}
      anchorOrigin={{ horizontal: "left", vertical: "bottom" }}>
      <MenuTitle>
        {t("history.selection.count", { count: songIds.length })}
      </MenuTitle>
      <MenuItem onClick={handlePlaylist}>
        {t("history.selection.add_to_playlist")}
      </MenuItem>
      {onDelete && playCount !== undefined && playCount > 0 && (
        <MenuItem onClick={handleDelete}>
          {t("history.selection.delete", { count: playCount })}
        </MenuItem>
      )}
    </Popover>
  );
}
