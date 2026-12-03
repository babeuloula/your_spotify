import { cloneElement, ReactElement } from "react";
import clsx from "clsx";
import { formatTrackLength } from "../../services/format";
import { useBooleanState, useLongPress } from "../../services/hooks/hooks";
import { getImage } from "../../services/tools";
import { Album, Track } from "../../services/types";
import TrackOptionsContent from "../TrackOptionsContent";
import Sheet from "../ui/Sheet";
import s from "./index.module.css";

interface LongClickableTrackProps {
  children: ReactElement;
  track: Track;
  artist?: { id: string; name: string };
  album?: Album | null;
}

/** Long press on a song opens its actions in a sheet */
export default function LongClickableTrack({
  children,
  track,
  artist,
  album,
}: LongClickableTrackProps) {
  const [isOpen, open, close] = useBooleanState();
  const longPressProps = useLongPress(open);

  return (
    <>
      {cloneElement(children, longPressProps)}
      <Sheet open={isOpen} onClose={close} title={track.name}>
        <div className={s.head}>
          <span
            aria-hidden="true"
            className={s.cover}
            style={{ backgroundImage: `url("${getImage(album ?? undefined)}")` }}
          />
          <span className={clsx("tr tn", s.sub)}>
            {[artist?.name, album?.name, formatTrackLength(track.duration_ms)]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <TrackOptionsContent track={track} artist={artist} onClose={close} />
      </Sheet>
    </>
  );
}
