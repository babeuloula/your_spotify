import { Fragment } from "react";
import { Link } from "react-router-dom";
import { formatListeningDuration } from "../../../../services/stats";
import Text from "../../../../components/Text";
import { useMobile } from "../../../../services/hooks/hooks";
import { ColumnDescription, GridRowWrapper } from "../../../../components/Grid";
import s from "./index.module.css";
import { useGenreGrid } from "./GenreGrid";

interface GenreProps {
  genre: string;
  artists: { id: string; name: string }[];
  count: number;
  totalCount: number;
  duration: number;
  totalDuration: number;
  rank: number;
}

export default function Genre({
  genre,
  artists,
  duration,
  totalDuration,
  count,
  totalCount,
  rank,
}: GenreProps) {
  const [isMobile, isTablet, isDesktop] = useMobile();
  const genreGrid = useGenreGrid();

  const artistNames = artists.map((artist) => artist.name).join(", ");

  const columns: ColumnDescription[] = [
    {
      ...genreGrid.rank,
      node: (
        <Text size="normal" element="strong">
          #{rank}
        </Text>
      ),
    },
    {
      ...genreGrid.title,
      node: (
        <Text size="normal" className={`otext ${s.genre}`} title={genre}>
          {genre}
        </Text>
      ),
    },
    {
      ...genreGrid.artists,
      node: !isTablet && (
        <Text size="normal" className="otext" title={artistNames}>
          {artists.map((artist, index) => (
            <Fragment key={artist.id}>
              {index > 0 && ", "}
              <Link to={`/artist/${artist.id}`} className={s.artist}>
                {artist.name}
              </Link>
            </Fragment>
          ))}
        </Text>
      ),
    },
    {
      ...genreGrid.count,
      node: (
        <Text size="normal" className={isMobile ? "right" : undefined}>
          {count}
          {!isMobile && (
            <>
              {" "}
              <Text size="normal">
                ({Math.floor((count / totalCount) * 10000) / 100}%)
              </Text>
            </>
          )}
        </Text>
      ),
    },
    {
      ...genreGrid.total,
      node: !isMobile && (
        <Text size="normal" className="center">
          {formatListeningDuration(duration)}
          {isDesktop && (
            <>
              {" "}
              <Text size="normal">
                ({Math.floor((duration / totalDuration) * 10000) / 100}%)
              </Text>
            </>
          )}
        </Text>
      ),
    },
  ];

  return <GridRowWrapper className={s.row} columns={columns} />;
}
