import { MouseEvent, useRef } from "react";
import { Popover } from "@mui/material";
import { DotsThreeVertical } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useBooleanState } from "../../services/hooks/hooks";
import { Track } from "../../services/types";
import TrackOptionsContent from "../TrackOptionsContent";
import s from "./index.module.css";

interface TrackOptionsProps {
  track: Track;
  artist?: { id: string; name: string };
}

export const TRACK_OPTIONS_WIDTH = 34;

/** ⋮ button of a song row (desktop) */
export default function TrackOptions({ track, artist }: TrackOptionsProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  const [isOpen, open, close] = useBooleanState();

  const handleClick = (event: MouseEvent) => {
    event.stopPropagation();
    open();
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={s.button}
        aria-label={t("track_options.label", { name: track.name })}
        aria-haspopup="menu"
        onClick={handleClick}>
        <DotsThreeVertical size={20} weight="bold" aria-hidden />
      </button>
      <Popover
        open={isOpen}
        onClose={close}
        onClick={(event) => event.stopPropagation()}
        anchorEl={() => ref.current!}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}>
        <TrackOptionsContent
          variant="menu"
          onClose={close}
          track={track}
          artist={artist}
        />
      </Popover>
    </>
  );
}
