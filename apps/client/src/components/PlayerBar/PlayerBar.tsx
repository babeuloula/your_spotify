import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, PlayArrow, SkipNext, SkipPrevious } from "@mui/icons-material";
import { IconButton, LinearProgress } from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { api, PlayerCommand, PlayerState } from "../../services/apis/api";
import { alertMessage } from "../../services/redux/modules/message/reducer";
import {
  selectIsPublic,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import {
  isSpotifyScopeMissing,
  useSpotifyScopeHint,
} from "../../services/spotifyScopes";
import IdealImage from "../IdealImage";
import Text from "../Text";
import s from "./index.module.css";

const POLL_PLAYING_MS = 7_000;
const POLL_IDLE_MS = 15_000;
const POLL_ERROR_MS = 60_000;
// Spotify takes a moment to apply a command
const REFRESH_AFTER_COMMAND_MS = 800;

const formatTime = (ms: number) => {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

const isVisible = () => document.visibilityState === "visible";

interface Snapshot {
  player: PlayerState;
  // Date.now() when the state was received, to interpolate the progress
  receivedAt: number;
}

const currentProgress = ({ player, receivedAt }: Snapshot, now: number) =>
  Math.min(
    player.track.durationMs,
    player.progressMs + (player.isPlaying ? Math.max(0, now - receivedAt) : 0),
  );

interface PlayerBarContentProps {
  withSider: boolean;
}

function PlayerBarContent({ withSider }: PlayerBarContentProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const showScopeHint = useSpotifyScopeHint();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // Spotify refuses to tell what is playing (missing permission...)
  const [unavailable, setUnavailable] = useState(false);
  // Commands need Spotify Premium
  const [controlsHidden, setControlsHidden] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const refreshSoon = useRef<() => void>(() => {});

  // Polls the player while the tab is visible
  useEffect(() => {
    if (unavailable) {
      return undefined;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (!stopped && isVisible()) {
        timer = setTimeout(fetchState, ms);
      }
    };

    const fetchState = async () => {
      clearTimeout(timer);
      if (stopped || !isVisible()) {
        return;
      }
      try {
        const { data } = await api.player();
        if (stopped) {
          return;
        }
        if (!data) {
          setSnapshot(null);
          schedule(POLL_IDLE_MS);
          return;
        }
        setSnapshot({ player: data, receivedAt: Date.now() });
        let next = POLL_IDLE_MS;
        if (data.isPlaying) {
          // Also refresh right after the end of the track
          const remaining = data.track.durationMs - data.progressMs;
          next = Math.max(1000, Math.min(POLL_PLAYING_MS, remaining + 1000));
        }
        schedule(next);
      } catch (e: any) {
        if (stopped) {
          return;
        }
        if (e?.response?.status === 403) {
          setSnapshot(null);
          setUnavailable(true);
          if (isSpotifyScopeMissing(e)) {
            showScopeHint();
          }
          return;
        }
        const retryAfter = e?.response?.data?.retryAfter;
        schedule(
          typeof retryAfter === "number"
            ? Math.max(retryAfter * 1000, POLL_IDLE_MS)
            : POLL_ERROR_MS,
        );
      }
    };

    const onVisibilityChange = () => {
      if (isVisible()) {
        fetchState().catch(console.error);
      } else {
        clearTimeout(timer);
      }
    };

    refreshSoon.current = () => schedule(REFRESH_AFTER_COMMAND_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    fetchState().catch(console.error);

    return () => {
      stopped = true;
      clearTimeout(timer);
      refreshSoon.current = () => {};
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [unavailable, showScopeHint]);

  // Moves the progress bar forward between two polls
  const isPlaying = Boolean(snapshot?.player.isPlaying);
  useEffect(() => {
    if (!isPlaying) {
      return undefined;
    }
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const sendCommand = useCallback(
    async (command: PlayerCommand) => {
      if (command === "play" || command === "pause") {
        // Optimistic, confirmed by the next poll
        const at = Date.now();
        setSnapshot((old) =>
          old
            ? {
                player: {
                  ...old.player,
                  isPlaying: command === "play",
                  progressMs: currentProgress(old, at),
                },
                receivedAt: at,
              }
            : old,
        );
      }
      try {
        await api.playerCommand(command);
      } catch (e: any) {
        const code = e?.response?.data?.code;
        if (code === "SPOTIFY_PREMIUM_REQUIRED") {
          setControlsHidden(true);
          dispatch(
            alertMessage({
              level: "info",
              message: t("player.premium_required"),
            }),
          );
        } else if (isSpotifyScopeMissing(e)) {
          showScopeHint();
        } else if (code === "SPOTIFY_NO_ACTIVE_DEVICE") {
          dispatch(
            alertMessage({
              level: "info",
              message: t("player.no_active_device"),
            }),
          );
        } else {
          dispatch(
            alertMessage({ level: "error", message: t("player.command_error") }),
          );
        }
      }
      refreshSoon.current();
    },
    [dispatch, showScopeHint, t],
  );

  if (!snapshot) {
    return null;
  }

  const { player } = snapshot;
  const { track, disallows } = player;
  const progress = currentProgress(snapshot, Math.max(now, snapshot.receivedAt));
  const percent =
    track.durationMs > 0 ? Math.min(100, (progress / track.durationMs) * 100) : 0;
  const artists = track.artists.map((artist) => artist.name).join(", ");

  return (
    <>
      {/* Keeps the end of the page reachable above the fixed bar */}
      <div className={s.spacer} />
      <div
        className={clsx(s.root, withSider && s.withsider)}
        role="region"
        aria-label={t("player.label")}>
        <LinearProgress
          variant="determinate"
          value={percent}
          className={s.progress}
        />
        <div className={s.content}>
          <IdealImage
            images={track.album.images}
            size={40}
            width={40}
            height={40}
            className={s.cover}
            alt={t("player.cover_alt")}
          />
          <div
            className={s.texts}
            title={
              player.device
                ? t("player.on_device", { device: player.device.name })
                : undefined
            }>
            <Text size="normal" element="div" className="otext">
              {track.known && track.id ? (
                <Link to={`/song/${track.id}`} className={s.link}>
                  {track.name}
                </Link>
              ) : (
                track.name
              )}
            </Text>
            <Text size="small" element="div" greyed className="otext">
              {artists}
            </Text>
          </div>
          <Text size="small" greyed className={s.time}>
            {formatTime(progress)} / {formatTime(track.durationMs)}
          </Text>
          {!controlsHidden && (
            <div className={s.controls}>
              <IconButton
                size="small"
                aria-label={t("player.previous")}
                title={t("player.previous")}
                disabled={disallows.skippingPrev}
                onClick={() => sendCommand("previous")}>
                <SkipPrevious />
              </IconButton>
              {player.isPlaying ? (
                <IconButton
                  aria-label={t("player.pause")}
                  title={t("player.pause")}
                  disabled={disallows.pausing}
                  onClick={() => sendCommand("pause")}>
                  <Pause />
                </IconButton>
              ) : (
                <IconButton
                  aria-label={t("player.play")}
                  title={t("player.play")}
                  disabled={disallows.resuming}
                  onClick={() => sendCommand("play")}>
                  <PlayArrow />
                </IconButton>
              )}
              <IconButton
                size="small"
                aria-label={t("player.next")}
                title={t("player.next")}
                disabled={disallows.skippingNext}
                onClick={() => sendCommand("next")}>
                <SkipNext />
              </IconButton>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

interface PlayerBarProps {
  // The fixed sider is displayed on the left
  withSider: boolean;
}

// What the logged user is listening to on Spotify, with basic controls.
// Not shown to guests, nor when nothing is playing.
export default function PlayerBar({ withSider }: PlayerBarProps) {
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);

  if (!user || user.isGuest || isPublic) {
    return null;
  }
  return <PlayerBarContent withSider={withSider} />;
}
