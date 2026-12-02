import { Fragment } from "react";
import { CircularProgress, Grid } from "@mui/material";
import { useTranslation } from "react-i18next";
import Header from "../../components/Header";
import SpotifyLink from "../../components/SpotifyLink";
import TitleCard from "../../components/TitleCard";
import { TrackStatsResponse } from "../../services/apis/api";
import { buildFromDateId } from "../../services/stats";
import Text from "../../components/Text";
import InlineArtist from "../../components/InlineArtist";
import ImageTwoLines from "../../components/ImageTwoLines";
import IdealImage from "../../components/IdealImage";
import InlineAlbum from "../../components/InlineAlbum";
import { DateFormatter } from "../../services/date";
import FirstAndLast from "./FirstAndLast";
import TrackRank from "./TrackRank/TrackRank";
import s from "./index.module.css";

interface TrackStatsProps {
  trackId: string;
  stats: TrackStatsResponse;
}

export default function TrackStats({ trackId, stats }: TrackStatsProps) {
  const { t } = useTranslation();
  if (!stats) {
    return <CircularProgress />;
  }

  const [bestPeriod, secondBestPeriod] = stats.bestPeriod;
  const albumById = Object.fromEntries(
    stats.listenedOn.map((item) => [item.album.id, item.album]),
  );

  return (
    <div>
      <Header
        left={
          <IdealImage
            className={s.headerimage}
            images={stats.album?.images}
            size={60}
            alt={t("track.image_alt")}
          />
        }
        right={<SpotifyLink type="track" id={stats.track.id} />}
        title={stats.track.name}
        subtitle={stats.artists.map((artist, index) => (
          <Fragment key={artist.id}>
            <InlineArtist artist={artist} size="normal" />
            {index < stats.artists.length - 1 && ", "}
          </Fragment>
        ))}
        hideInterval
      />
      <div className={s.content}>
        <div className={s.header}>
          <TrackRank trackId={trackId} />
        </div>
        <Grid
          container
          spacing={2}
          sx={{ justifyContent: "flex-start", alignItems: "flex-start" }}
          style={{ marginTop: 0 }}>
          <Grid
            container
            size={{ xs: 12, lg: 6 }}
            sx={{ justifyContent: "flex-start", alignItems: "flex-start" }}
            spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TitleCard title={t("track.artists")}>
                {stats.artists.map((artist, index) => (
                  <ImageTwoLines
                    key={artist.id}
                    className={s.recentitem}
                    image={<IdealImage images={artist.images} size={48} />}
                    first={<InlineArtist artist={artist} size="normal" />}
                    second={
                      index === 0
                        ? t("track.main_artist")
                        : t("track.featured_artist")
                    }
                  />
                ))}
              </TitleCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TitleCard title={t("track.listened_on")}>
                {stats.listenedOn.map(({ album, count }) => (
                  <ImageTwoLines
                    key={album.id}
                    className={s.recentitem}
                    image={<IdealImage images={album.images} size={48} />}
                    first={<InlineAlbum album={album} size="normal" />}
                    second={t("track.times", { count })}
                  />
                ))}
              </TitleCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TitleCard title={t("track.times_listened")}>
                <Text element="strong" size="big">
                  {stats.total.count}
                </Text>
              </TitleCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FirstAndLast
                firstDate={new Date(stats.firstLast.first.played_at)}
                lastDate={new Date(stats.firstLast.last.played_at)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TitleCard
                title={t("track.top_two_months", { name: stats.track.name })}>
                {bestPeriod && (
                  <div className={s.bestperiod}>
                    <Text element="strong" size="normal">
                      {DateFormatter.toMonthStringYear(
                        buildFromDateId(bestPeriod._id),
                      )}
                    </Text>
                    <Text size="normal">
                      {t("track.period_count", {
                        count: bestPeriod.count,
                        percent: Math.floor(
                          (bestPeriod.count / bestPeriod.total) * 100,
                        ),
                      })}
                    </Text>
                  </div>
                )}
                {secondBestPeriod && (
                  <div className={s.bestperiod}>
                    <Text element="strong" size="normal">
                      {DateFormatter.toMonthStringYear(
                        buildFromDateId(secondBestPeriod._id),
                      )}
                    </Text>
                    <Text size="normal">
                      {t("track.period_count", {
                        count: secondBestPeriod.count,
                        percent: Math.floor(
                          (secondBestPeriod.count / secondBestPeriod.total) *
                            100,
                        ),
                      })}
                    </Text>
                  </div>
                )}
              </TitleCard>
            </Grid>
          </Grid>
          <Grid size={{ lg: 6, xs: 12 }}>
            <TitleCard title={t("track.recently_played_on")}>
              {stats.recentHistory.map((info) => {
                const album = albumById[info.albumId] ?? stats.album;
                return (
                  <ImageTwoLines
                    className={s.recentitem}
                    key={info._id}
                    image={<IdealImage images={album?.images} size={48} />}
                    first={<InlineAlbum album={album} size="normal" />}
                    second={DateFormatter.toMinuteHourDayMonthYear(
                      new Date(info.played_at),
                    )}
                  />
                );
              })}
            </TitleCard>
          </Grid>
        </Grid>
      </div>
    </div>
  );
}
