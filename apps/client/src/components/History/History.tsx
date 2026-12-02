import { useState } from "react";
import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import InfiniteScroll from "react-infinite-scroll-component";
import { api } from "../../services/apis/api";
import Loader from "../Loader";
import TitleCard from "../TitleCard";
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
import { GridWrapper } from "../Grid";
import { useInfiniteScroll } from "../../services/hooks/scrolling";
import CheckboxWithText from "../CheckboxWithText";
import {
  Selectable,
  SelectableContextProvider,
  SelectableHeader,
} from "../Selectable/Selectable.context";
import { setPlaylistContext } from "../../services/redux/modules/playlist/reducer";
import { useIsGuest } from "../../services/hooks/hooks";
import { RightClickable } from "../RightClickable/RightClickable";
import { useSelectTracks } from "../../services/hooks/useSelectTrack";
import TrackHeader from "./Track/TrackHeader";
import Track from "./Track";
import { TrackSelectionPopup } from "./Track/TrackSelectionPopup";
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

  return (
    <>
      <TitleCard
        title={t("history.title")}
        info={t("history.info")}
        right={
          <div className={s.right}>
            {!isGuest && !isPublic && (
              <Button size="small" onClick={toggleSelectMode}>
                {selectMode
                  ? t("history.multi_select.done")
                  : t("history.multi_select.start")}
              </Button>
            )}
            <CheckboxWithText
              checked={followInterval}
              onChecked={handleSetFollowInterval}
              text={t("history.follow_interval")}
            />
          </div>
        }>
        {selectMode && (
          <div className={s.selectionBar}>
            <span>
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
            loader={<Loader />}>
            <GridWrapper>
              <SelectableHeader>
                <TrackHeader />
              </SelectableHeader>
              {items.map((item, index) => (
                <Selectable key={item.played_at} index={index}>
                  <RightClickable index={index} onRightClick={setAnchor}>
                    <Track
                      listenedAt={new Date(item.played_at)}
                      artists={item.track.full_artists}
                      album={item.track.full_album}
                      track={item.track}
                    />
                  </RightClickable>
                </Selectable>
              ))}
            </GridWrapper>
          </InfiniteScroll>
        </SelectableContextProvider>
      </TitleCard>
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
