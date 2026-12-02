import { CircularProgress, LinearProgress } from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Text from "../../components/Text";
import TitleCard from "../../components/TitleCard";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { formatListeningDuration } from "../../services/stats";
import s from "./index.module.css";

// Listening time of the users sharing their stats (and of the logged user)
// over the period selected in the header
export default function Leaderboard() {
  const { t } = useTranslation();
  const { interval } = useSelector(selectRawIntervalDetail);
  const entries = useAPI(
    api.communityLeaderboard,
    interval.start,
    interval.end,
  );

  const maxDuration = Math.max(1, ...(entries ?? []).map((e) => e.durationMs));

  return (
    <TitleCard
      title={t("community.leaderboard.title")}
      info={t("community.leaderboard.info")}>
      {!entries && <CircularProgress size={24} />}
      {entries && entries.length <= 1 && (
        <Text size="normal" greyed className={s.leaderboardEmpty}>
          {t("community.leaderboard.alone")}
        </Text>
      )}
      {entries && (
        <div className={s.leaderboard}>
          {entries.map((entry, k) => (
            <div
              key={entry.id}
              className={clsx(s.leaderboardRow, { [s.me]: entry.me })}>
              <Text element="strong" size="big" className={s.rank}>
                #{k + 1}
              </Text>
              <div className={s.leaderboardUser}>
                <div className={s.leaderboardLine}>
                  <Text size="normal" weight={entry.me ? "bold" : undefined}>
                    {entry.me
                      ? t("community.leaderboard.you", {
                          username: entry.username,
                        })
                      : entry.username}
                  </Text>
                  <Text size="normal">
                    {formatListeningDuration(entry.durationMs)}
                  </Text>
                </div>
                <LinearProgress
                  variant="determinate"
                  value={(entry.durationMs / maxDuration) * 100}
                />
                <Text size="small" greyed>
                  {t("community.plays", { count: entry.count })}
                </Text>
              </div>
            </div>
          ))}
        </div>
      )}
    </TitleCard>
  );
}
