import { CircularProgress, Grid } from "@mui/material";
import { useTranslation } from "react-i18next";
import { TimelapseOutlined } from "@mui/icons-material";
import Header from "../../components/Header";
import SpotifyLink from "../../components/SpotifyLink";
import { AlbumStatsResponse } from "../../services/apis/api";
import InlineArtist from "../../components/InlineArtist";
import IdealImage from "../../components/IdealImage";
import FirstAndLast from "../ArtistStats/FirstAndLast";
import InlineTrack from "../../components/InlineTrack";
import TitleCard from "../../components/TitleCard";
import Text from "../../components/Text";
import ImageTwoLines from "../../components/ImageTwoLines";
import { msToDuration } from "../../services/stats";
import s from "./index.module.css";
import AlbumRank from "./AlbumRank";
import AlbumTracklist from "./AlbumTracklist";

interface AlbumStatsProps {
  stats: AlbumStatsResponse;
}

export default function AlbumStats({ stats }: AlbumStatsProps) {
  const { t } = useTranslation();
  if (!stats) {
    return <CircularProgress />;
  }

  return (
    <div>
      <Header
        left={
          <IdealImage
            className={s.headerimage}
            images={stats.album.images}
            size={60}
            alt={t("album.image_alt")}
          />
        }
        right={<SpotifyLink type="album" id={stats.album.id} />}
        title={stats.album.name}
        subtitle={stats.artists.map((artist, k) => (
          <>
            <InlineArtist size="normal" artist={artist} key={artist.id} />
            {k < stats.artists.length - 1 && ", "}
          </>
        ))}
        hideInterval
      />
      <div className={s.content}>
        <div className={s.header}>
          <AlbumRank albumId={stats.album.id} />
        </div>
        <Grid
          container
          sx={{ justifyContent: "flex-start", alignItems: "flex-start" }}
          spacing={2}
          style={{ marginTop: 0 }}>
          <Grid
            container
            size={{ xs: 12, lg: 6 }}
            sx={{ justifyContent: "flex-start", alignItems: "flex-start" }}
            spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TitleCard
                title={t("album.context")}
                contentClassName={s.context}>
                <div className={s.artists}>
                  {stats.artists.map((artist) => (
                    <ImageTwoLines
                      key={artist.id}
                      image={<IdealImage images={artist.images} size={48} />}
                      first={<InlineArtist size="normal" artist={artist} />}
                      second={t("album.artist")}
                    />
                  ))}
                </div>
                <ImageTwoLines
                  image={<TimelapseOutlined color="primary" fontSize="large" />}
                  first={t("album.duration_tracks", {
                    duration: msToDuration(
                      stats.tracks.reduce(
                        (acc, { track }) => track.duration_ms + acc,
                        0,
                      ),
                    ),
                    count: stats.tracks.length,
                  })}
                  second={t("album.total_duration")}
                />
              </TitleCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FirstAndLast
                firstImages={stats.album.images}
                lastImages={stats.album.images}
                firstDate={new Date(stats.firstLast.first.played_at)}
                lastDate={new Date(stats.firstLast.last.played_at)}
                firstElement={
                  <InlineTrack
                    size="normal"
                    track={stats.firstLast.first.track}
                  />
                }
                lastElement={
                  <InlineTrack
                    size="normal"
                    track={stats.firstLast.last.track}
                  />
                }
              />
            </Grid>
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }}>
            <TitleCard title={t("album.most_listened_tracks")}>
              {stats.tracks.map(({ track, count }, k) => (
                <div key={track.id} className={s.ml}>
                  <Text element="strong" size="big" className={s.mlrank}>
                    #{k + 1}
                  </Text>
                  <ImageTwoLines
                    image={
                      <IdealImage
                        className={s.cardimg}
                        images={stats.album.images}
                        size={48}
                        alt={t("album.cover")}
                      />
                    }
                    first={<InlineTrack size="normal" track={track} />}
                    second={t("album.times", { count })}
                  />
                </div>
              ))}
            </TitleCard>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <AlbumTracklist albumId={stats.album.id} />
          </Grid>
        </Grid>
      </div>
    </div>
  );
}
