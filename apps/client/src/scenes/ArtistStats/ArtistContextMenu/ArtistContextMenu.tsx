import { useTranslation } from "react-i18next";
import BlacklistArtistDialog from "../../../components/BlacklistArtistDialog";
import ThreePoints from "../../../components/ThreePoints";
import { ThreePointItem } from "../../../components/ThreePoints/ThreePoints";
import { useSheetState } from "../../../services/hooks/hooks";
import { compact, conditionalEntry } from "../../../services/tools";

interface ArtistContextMenuProps {
  artistId: string;
  artistName: string;
  blacklisted: boolean;
}

export default function ArtistContextMenu({
  artistId,
  artistName,
  blacklisted,
}: ArtistContextMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen, setClosed] = useSheetState();

  const items: Array<ThreePointItem> = compact([
    conditionalEntry(
      { label: t("blacklist.action"), onClick: setOpen, style: "destructive" },
      !blacklisted,
    ),
    conditionalEntry(
      {
        label: t("blacklist.unaction"),
        onClick: setOpen,
        style: "destructive",
      },
      blacklisted,
    ),
  ]);

  return (
    <>
      <ThreePoints items={items} />
      <BlacklistArtistDialog
        blacklisted={blacklisted}
        artistId={open ? artistId : undefined}
        artistName={artistName}
        onClose={setClosed}
      />
    </>
  );
}
