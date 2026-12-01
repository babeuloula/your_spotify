import { useSelector } from "react-redux";
import {
  Button,
  IconButton,
  Table,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import { PlayArrow } from "@mui/icons-material";
import { ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import Header from "../../components/Header";
import {
  selectRawIntervalDetail,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { api } from "../../services/apis/api";
import { Timesplit } from "../../services/types";
import TitleCard from "../../components/TitleCard";
import Text from "../../components/Text";

interface Request<T> {
  title: string;
  prepare?: () => Promise<T>;
  request: (prepared: T) => Promise<any>;
}

const NOT_FINISHED_REQUEST = -1;
const FAILED_REQUEST = -2;

export default function Benchmarks() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);

  const [elapsedTime, setElapsedTime] = useState<Record<string, number>>({});

  const user = useSelector(selectUser);

  if (!user) {
    return null;
  }

  const NB = 30;
  const OFFSET = 0;

  const requests = [
    {
      title: t("benchmarks.requests.tracks"),
      request: () => api.getTracks(interval.start, interval.end, 20, OFFSET),
    },
    {
      title: t("benchmarks.requests.most_listened"),
      request: () =>
        api.mostListened(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.most_listened_artists"),
      request: () =>
        api.mostListenedArtist(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.songs_per"),
      request: () => api.songsPer(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.time_per"),
      request: () => api.timePer(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.feat_ratio"),
      request: () => api.featRatio(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.album_date_ratio"),
      request: () =>
        api.albumDateRatio(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.different_artists_per"),
      request: () =>
        api.differentArtistsPer(interval.start, interval.end, Timesplit.all),
    },
    {
      title: t("benchmarks.requests.time_per_hour_of_day"),
      request: () => api.timePerHourOfDay(interval.start, interval.end),
    },
    {
      title: t("benchmarks.requests.best_songs"),
      request: () => api.getBestSongs(interval.start, interval.end, NB, OFFSET),
    },
    {
      title: t("benchmarks.requests.best_artists"),
      request: () =>
        api.getBestArtists(interval.start, interval.end, NB, OFFSET),
    },
    {
      title: t("benchmarks.requests.best_albums"),
      request: () =>
        api.getBestAlbums(interval.start, interval.end, NB, OFFSET),
    },
    {
      title: t("benchmarks.requests.best_songs_of_hour"),
      request: () => api.getBestSongsOfHour(interval.start, interval.end),
    },
    {
      title: t("benchmarks.requests.best_albums_of_hour"),
      request: () => api.getBestAlbumsOfHour(interval.start, interval.end),
    },
    {
      title: t("benchmarks.requests.best_artists_of_hour"),
      request: () => api.getBestArtistsOfHour(interval.start, interval.end),
    },
    {
      title: t("benchmarks.requests.longest_sessions"),
      request: () => api.getLongestSessions(interval.start, interval.end),
    },
    {
      title: t("benchmarks.requests.artist_page"),
      prepare: async () => {
        const { data: bestArtists } = await api.getBestArtists(
          interval.start,
          interval.end,
          1,
          0,
        );
        const [bestArtist] = bestArtists;
        return bestArtist?.artist.id;
      },
      request: async (bestArtistId: string) => api.getArtistStats(bestArtistId),
    },
    {
      title: t("benchmarks.requests.album_page"),
      prepare: async () => {
        const { data: bestAlbums } = await api.getBestAlbums(
          interval.start,
          interval.end,
          1,
          0,
        );
        const [bestAlbum] = bestAlbums;
        return bestAlbum?.album.id;
      },
      request: async (bestAlbumId: string) => api.getAlbumStats(bestAlbumId),
    },
    {
      title: t("benchmarks.requests.track_page"),
      prepare: async () => {
        const { data: bestTracks } = await api.getBestSongs(
          interval.start,
          interval.end,
          1,
          0,
        );
        const [bestTrack] = bestTracks;
        return bestTrack?.track.id;
      },
      request: async (bestTrackId: string) => api.getTrackStats(bestTrackId),
    },
  ] as const satisfies Request<any>[];

  const run = async (req: Request<any>) => {
    setElapsedTime((prev) => ({ ...prev, [req.title]: NOT_FINISHED_REQUEST }));
    let prepared = undefined;
    if (req.prepare) {
      prepared = await req.prepare();
    }
    if (!prepared && req.prepare) {
      setElapsedTime((prev) => ({ ...prev, [req.title]: FAILED_REQUEST }));
      return;
    }
    const start = Date.now();
    const { data: result } = await req.request(prepared);
    console.log("Result", result);
    const end = Date.now();
    setElapsedTime((prev) => ({ ...prev, [req.title]: end - start }));
  };

  const runAll = async () => {
    // We need to run the requests in sequence to get a more
    // accurate measure of the time it takes to run each request separately.
    for (const req of requests) {
      await run(req);
    }
  };

  return (
    <div>
      <Header
        title={t("benchmarks.title")}
        subtitle={t("benchmarks.subtitle")}
      />
      <TitleCard
        title={t("benchmarks.title")}
        right={
          <Button variant="contained" onClick={runAll}>
            {t("benchmarks.run_all")}
          </Button>
        }>
        <Table>
          <TableHead>
            <TableCell>{t("benchmarks.request")}</TableCell>
            <TableCell align="right">
              {t("benchmarks.elapsed_time")}
            </TableCell>
            <TableCell
              padding="none"
              align="right"
              style={{ paddingRight: 24 }}>
              {t("benchmarks.actions")}
            </TableCell>
          </TableHead>
          {requests.map((req) => {
            let elapsed: ReactNode;
            const requestTimeElapsed = elapsedTime[req.title];
            if (requestTimeElapsed === NOT_FINISHED_REQUEST) {
              elapsed = <i>{t("benchmarks.loading")}</i>;
            } else if (requestTimeElapsed === FAILED_REQUEST) {
              elapsed = <i>{t("benchmarks.failed")}</i>;
            } else if (requestTimeElapsed) {
              elapsed = t("benchmarks.elapsed_ms", { ms: requestTimeElapsed });
            }

            return (
              <TableRow key={req.title}>
                <TableCell component="th" scope="row">
                  <Text size="normal">{req.title}</Text>
                </TableCell>
                <TableCell align="right">
                  <Text size="normal">{elapsed}</Text>
                </TableCell>
                <TableCell
                  padding="none"
                  align="right"
                  style={{ paddingRight: 12 }}>
                  <IconButton color="success" onClick={() => run(req)}>
                    <PlayArrow />
                  </IconButton>
                </TableCell>
              </TableRow>
            );
          })}
        </Table>
      </TitleCard>
    </div>
  );
}
