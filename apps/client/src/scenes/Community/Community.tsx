import {
  Avatar,
  Chip,
  CircularProgress,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
} from "@mui/material";
import clsx from "clsx";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Header from "../../components/Header";
import Text from "../../components/Text";
import TitleCard from "../../components/TitleCard";
import { api, CommunityProfile } from "../../services/apis/api";
import { DateFormatter } from "../../services/date";
import { useAPI } from "../../services/hooks/hooks";
import { useNavigate } from "../../services/hooks/useNavigate";
import { setViewAs } from "../../services/redux/modules/user/reducer";
import { selectViewAs } from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import s from "./index.module.css";
import Leaderboard from "./Leaderboard";

function profileDetails(t: TFunction, profile: CommunityProfile) {
  const plays = t("community.plays", { count: profile.plays });
  if (!profile.firstListenedAt) {
    return plays;
  }
  const since = t("community.since", {
    date: DateFormatter.toDayMonthYear(new Date(profile.firstListenedAt)),
  });
  return `${plays} · ${since}`;
}

export default function Community() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const viewAs = useSelector(selectViewAs);
  const profiles = useAPI(api.community);

  const view = (profile: CommunityProfile) => {
    dispatch(setViewAs(profile));
    navigate("/");
  };

  return (
    <div>
      <Header
        title={t("community.title")}
        subtitle={t("community.subtitle")}
      />
      <div className={clsx(s.content, s.cards)}>
        <Leaderboard />
        {!profiles && <CircularProgress className={s.loader} />}
        {profiles && (
          <TitleCard title={t("community.users")}>
            {profiles.length === 0 && (
              <Text size="normal">{t("community.empty")}</Text>
            )}
            <List>
              {profiles.map((profile) => (
                <ListItemButton
                  key={profile.id}
                  selected={viewAs?.id === profile.id}
                  onClick={() => view(profile)}>
                  <ListItemAvatar>
                    <Avatar>{profile.username.charAt(0).toUpperCase()}</Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={profile.username}
                    secondary={profileDetails(t, profile)}
                  />
                  {!profile.profilePublic && (
                    <Chip size="small" label={t("community.private_admin")} />
                  )}
                </ListItemButton>
              ))}
            </List>
          </TitleCard>
        )}
      </div>
    </div>
  );
}
