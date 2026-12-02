import { Button, CircularProgress, Switch } from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { api } from "../../../services/apis/api";
import { DateFormatter } from "../../../services/date";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { LikedSongsSync } from "../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../services/redux/tools";
import { isSpotifyScopeMissing } from "../../../services/spotifyScopes";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

const POLL_MS = 3000;

export default function LikedSongsPlaylist() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const [state, setState] = useState<LikedSongsSync | undefined>(
    user?.likedSongsSync,
  );
  const [pending, setPending] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.getLikedSongsSync();
      setState(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    refresh().catch(console.error);
  }, [refresh]);

  const syncing = state?.status === "syncing";
  useEffect(() => {
    if (!syncing) {
      return undefined;
    }
    const id = setInterval(() => {
      refresh().catch(console.error);
    }, POLL_MS);
    return () => clearInterval(id);
  }, [syncing, refresh]);

  const showError = (e: any) => {
    console.error(e);
    let message = t("liked_songs.errors.request");
    if (isSpotifyScopeMissing(e)) {
      message = t("liked_songs.errors.scope_missing");
    } else if (e?.response?.data?.code === "SPOTIFY_RATE_LIMITED") {
      message = t("liked_songs.errors.rate_limited");
    }
    dispatch(alertMessage({ level: "error", message }));
  };

  const run = async (request: () => Promise<{ data: LikedSongsSync }>) => {
    setPending(true);
    try {
      const { data } = await request();
      setState(data);
    } catch (e) {
      showError(e);
    } finally {
      setPending(false);
    }
  };

  const enabled = Boolean(state?.enabled);
  const playlistId = state?.playlistId;

  let status: React.ReactNode = null;
  if (syncing) {
    status = (
      <span className={s.status}>
        <CircularProgress size={14} />
        {t("liked_songs.status.syncing")}
      </span>
    );
  } else if (state?.status === "failed") {
    status = t(`liked_songs.status.failed.${state.error ?? "UNKNOWN"}`);
  } else if (state?.lastSyncAt) {
    status = t("liked_songs.status.synced", {
      date: DateFormatter.toMinuteHourDayMonthYear(new Date(state.lastSyncAt)),
      count: state.trackCount ?? 0,
    });
  }

  return (
    <TitleCard title={t("liked_songs.title")}>
      <Text element="div" size="normal" className={s.help}>
        {t("liked_songs.help")}
      </Text>
      <SettingLine
        left={t("liked_songs.label")}
        right={
          <Switch
            checked={enabled}
            disabled={pending || !state}
            onChange={(_, checked) => {
              run(() => api.setLikedSongsSync(checked)).catch(console.error);
            }}
          />
        }
      />
      {enabled && status && (
        <SettingLine left={t("liked_songs.status.label")} right={status} />
      )}
      {enabled && (
        <div className={s.row}>
          {playlistId && (
            <Button
              href={`https://open.spotify.com/playlist/${playlistId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("liked_songs.open")}
            </Button>
          )}
          <Button
            variant="contained"
            disabled={pending || syncing}
            onClick={() => {
              run(api.syncLikedSongsNow).catch(console.error);
            }}
          >
            {t("liked_songs.sync_now")}
          </Button>
        </div>
      )}
      {enabled && playlistId && (
        <iframe
          // Reloaded after each sync to show the new content
          key={state?.lastSyncAt ?? ""}
          title={t("liked_songs.preview")}
          className={s.embed}
          src={`https://open.spotify.com/embed/playlist/${playlistId}`}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      )}
    </TitleCard>
  );
}
