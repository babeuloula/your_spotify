import { Fragment, useState } from "react";
import clsx from "clsx";
import { isSameDay, subDays } from "date-fns";
import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import InfiniteScroll from "react-infinite-scroll-component";
import { api } from "../../services/apis/api";
import {
  selectIsPublic,
  selectRawAllInterval,
  selectRawIntervalDetail,
} from "../../services/redux/modules/user/selector";
import { alertMessage } from "../../services/redux/modules/message/reducer";
import { useAppDispatch } from "../../services/redux/tools";
import { compact } from "../../services/tools";
import Dialog from "../Dialog";
import LoadingButton from "../LoadingButton";
import SimpleDialogContent from "../SimpleDialogContent";
import { useInfiniteScroll } from "../../services/hooks/scrolling";
import CheckboxWithText from "../CheckboxWithText";
import {
  Selectable,
  SelectableContextProvider,
} from "../Selectable/Selectable.context";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import { useIsGuest } from "../../services/hooks/hooks";
import { RightClickable } from "../RightClickable/RightClickable";
import { useSelectTracks } from "../../services/hooks/useSelectTrack";
import { TrackSelectionPopup } from "./Track/TrackSelectionPopup";
import { getLocale } from "../../services/date";
import { formatTime } from "../../services/format";
import { getImage } from "../../services/tools";
import MediaRow from "../design/MediaRow";
import { useSider } from "../Layout/useSider";
import LongClickableTrack from "../LongClickableTrack";
import TrackOptions from "../TrackOptions";
import s from "./index.module.css";

const DELETE_CHUNK_SIZE = 500;

export default function History() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const { interval: allInterval } = useSelector(selectRawAllInterval);
  const [followInterval, setFollowInterval] = useState(true);
  const dispatch = useAppDispatch();
  const isPublic = useSelector(selectIsPublic);
  const isGuest = useIsGuest();
  const [selectMode, setSelectMode] = useState(false);
  const { siderIsDrawer: mobile } = useSider();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { items, hasMore, onNext, removeItems } = useInfiniteScroll(
    followInterval ? interval : allInterval,
    api.getTracks,
  );

  const handleSetFollowInterval = (value: boolean) => {
    setFollowInterval(value);
  };

  const { anchor, selectedTracks, setAnchor, setSelectedTracks, uniqSongIds } =
    useSelectTracks({ tracks: items });

  const selectedPlayIds = compact(
    selectedTracks.map((index) => items[index]?._id),
  );

  const toggleSelectMode = () => {
    setSelectMode(!selectMode);
    setSelectedTracks([]);
  };

  const addSelectionToPlaylist = () => {
    dispatch(setPlaylistContext({ type: "specific", songIds: uniqSongIds }));
  };

  const doDelete = async () => {
    setDeleting(true);
    const deleted = new Set<string>();
    try {
      let deletedCount = 0;
      // The server caps the number of plays deleted per request
      for (let i = 0; i < selectedPlayIds.length; i += DELETE_CHUNK_SIZE) {
        const chunk = selectedPlayIds.slice(i, i + DELETE_CHUNK_SIZE);
        const { data } = await api.deleteHistory(chunk);
        chunk.forEach((id) => deleted.add(id));
        deletedCount += data.deleted;
      }
      dispatch(
        alertMessage({
          level: "success",
          message: t("history.delete.success", { count: deletedCount }),
        }),
      );
    } catch (e) {
      console.error(e);
      dispatch(
        alertMessage({ level: "error", message: t("history.delete.error") }),
      );
    } finally {
      if (deleted.size > 0) {
        removeItems((item) => deleted.has(item._id));
        setSelectedTracks([]);
      }
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const dayLabel = (date: Date) => {
    const formatted = new Intl.DateTimeFormat(getLocale(), {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
    const today = new Date();
    if (isSameDay(date, today)) {
      return t("home.today_day", { date: formatted });
    }
    if (isSameDay(date, subDays(today, 1))) {
      return t("home.yesterday_day", { date: formatted });
    }
    return formatted;
  };

  return (
    <>
      <div className={s.toolbar}>
        <CheckboxWithText
          checked={followInterval}
          onChecked={handleSetFollowInterval}
          text={t("history.follow_interval")}
        />
        {!isGuest && !isPublic && (
          <button type="button" className={s.select} onClick={toggleSelectMode}>
            {selectMode
              ? t("history.multi_select.done")
              : t("history.multi_select.start")}
          </button>
        )}
      </div>
      {selectMode && (
        <div className={s.selectionBar}>
          <span className={s.selectioncount}>
            {t("history.selection.count", { count: uniqSongIds.length })}
          </span>
          <Button
            size="small"
            variant="contained"
            disabled={uniqSongIds.length === 0}
            onClick={addSelectionToPlaylist}>
            {t("history.selection.add_to_playlist")}
          </Button>
          <Button
            size="small"
            color="error"
            disabled={selectedPlayIds.length === 0}
            onClick={() => setDeleteOpen(true)}>
            {t("history.selection.delete", {
              count: selectedPlayIds.length,
            })}
          </Button>
        </div>
      )}
      <SelectableContextProvider
        selected={selectedTracks}
        setSelected={setSelectedTracks}
        checkboxMode={selectMode}>
        <InfiniteScroll
          dataLength={items.length}
          hasChildren={items.length > 0}
          next={onNext}
          hasMore={hasMore}
          loader={<div className={clsx("sk", s.skeleton)} />}>
          <ol className={s.list}>
            {items.map((item, index) => {
              const date = new Date(item.played_at);
              const day = dayLabel(date);
              const previous = items[index - 1];
              const newDay =
                !previous || dayLabel(new Date(previous.played_at)) !== day;
              const artists = item.track.full_artists;
              return (
                <Fragment key={item._id}>
                  {newDay && <li className={clsx("cap", s.day)}>{day}</li>}
                  <li>
                    <Selectable index={index}>
                      <RightClickable index={index} onRightClick={setAnchor}>
                        <LongClickableTrack
                          track={item.track}
                          artist={artists[0]}
                          album={item.track.full_album}>
                          <MediaRow
                            image={getImage(item.track.full_album)}
                            title={item.track.name}
                            titleTo={`/song/${item.track.id}`}
                            subtitle={[
                              artists.map((artist) => artist.name).join(", "),
                              item.track.full_album?.name,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                            aside={formatTime(date)}
                            actions={
                              mobile || selectMode ? undefined : (
                                <TrackOptions
                                  track={item.track}
                                  artist={artists[0]}
                                />
                              )
                            }
                          />
                        </LongClickableTrack>
                      </RightClickable>
                    </Selectable>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        </InfiniteScroll>
      </SelectableContextProvider>
      <TrackSelectionPopup
        anchor={anchor}
        onClose={() => setAnchor(undefined)}
        songIds={uniqSongIds}
        playCount={selectedPlayIds.length}
        onDelete={isPublic ? undefined : () => setDeleteOpen(true)}
      />
      <Dialog
        title={t("history.delete.dialog_title")}
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}>
        <SimpleDialogContent
          message={t("history.delete.dialog_content", {
            count: selectedPlayIds.length,
          })}
          actions={
            <>
              <Button onClick={() => setDeleteOpen(false)} disabled={deleting}>
                {t("history.delete.cancel")}
              </Button>
              <LoadingButton
                loading={deleting}
                onClick={doDelete}
                color="error"
                variant="contained">
                {t("history.delete.confirm")}
              </LoadingButton>
            </>
          }
        />
      </Dialog>
    </>
  );
}
