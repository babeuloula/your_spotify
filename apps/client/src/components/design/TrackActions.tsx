import { useRef, useState } from "react";
import { Popover } from "@mui/material";
import { DotsThree } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Track } from "../../services/types";
import TrackOptionsContent from "../TrackOptionsContent";
import s from "./detail.module.css";

/** Round "⋯" button of a song page: play, queue, add to a playlist */
export default function TrackActions({ track }: { track: Track }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={s.round}
        aria-label={t("artist.more_actions")}
        aria-haspopup="menu"
        onClick={() => setOpen(true)}>
        <DotsThree size={22} weight="bold" aria-hidden />
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorEl={ref.current}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}>
        <TrackOptionsContent
          variant="menu"
          track={track}
          onClose={() => setOpen(false)}
        />
      </Popover>
    </>
  );
}
