import { CaretRight } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import { api, CommunityProfile } from "../../services/apis/api";
import { durationParts, formatNumber } from "../../services/format";
import { useAPI } from "../../services/hooks/hooks";
import { useNavigate } from "../../services/hooks/useNavigate";
import { selectAffinityEnabled } from "../../services/redux/modules/settings/selector";
import { setViewAs } from "../../services/redux/modules/user/reducer";
import {
  selectRawIntervalDetail,
  selectViewAs,
} from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import s from "./index.module.css";

// Muted colors for the initials, picked from the name
const AVATAR_COLORS = [
  "#5B4A7A",
  "#2F5D46",
  "#7A4A2E",
  "#3D5A7A",
  "#6B6B6B",
  "#7A3D52",
  "#4D5A2E",
];

function avatarColor(name: string) {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) % 1000;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className={clsx("d", s.avatar)}
      aria-hidden="true"
      style={{ background: avatarColor(name) }}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export default function Community() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const viewAs = useSelector(selectViewAs);
  const affinityEnabled = useSelector(selectAffinityEnabled);
  const { interval } = useSelector(selectRawIntervalDetail);
  const profiles = useAPI(api.community);
  const entries = useAPI(api.communityLeaderboard, interval.start, interval.end);

  const view = (profile: CommunityProfile | null) => {
    dispatch(setViewAs(profile));
    navigate("/");
  };

  const loading = !profiles || !entries;
  const max = Math.max(1, ...(entries ?? []).map((entry) => entry.durationMs));
  const ranked = new Set((entries ?? []).map((entry) => entry.id));
  // Profiles the leaderboard leaves out (private ones, shown to admins)
  const others = (profiles ?? []).filter((profile) => !ranked.has(profile.id));
  const names = (entries ?? [])
    .filter((entry) => !entry.me)
    .slice(0, 2)
    .map((entry) => entry.username);

  return (
    <div>
      <Header title={t("community.title")} />
      {loading ? (
        <div className={s.loading} aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className={clsx("sk", s.skrow)} />
          ))}
        </div>
      ) : (
        <>
          <p className={clsx("tn", s.intro)}>
            {entries.length <= 1
              ? t("community.leaderboard.alone")
              : t("community.intro", { count: entries.length })}
          </p>
          <ol className={s.list}>
            {entries.map((entry, index) => {
              const profile = profiles.find((p) => p.id === entry.id);
              const { hours, minutes } = durationParts(entry.durationMs);
              const content = (
                <>
                  <span className={clsx("d", s.rank)}>{index + 1}</span>
                  <Avatar name={entry.username} />
                  <span className={s.texts}>
                    <span className={s.name}>
                      {entry.username}
                      {entry.me && (
                        <span className={s.you}>{t("community.you")}</span>
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className={clsx(s.bar, entry.me && s.barme)}
                      style={{ width: `${(entry.durationMs / max) * 100}%` }}
                    />
                    <span className={clsx("tr", s.top)}>
                      {entry.topArtist
                        ? t("community.top_artist", { name: entry.topArtist.name })
                        : t("community.plays", { count: entry.count })}
                    </span>
                  </span>
                  <span className={clsx("d", s.time)}>
                    {formatNumber(hours)}
                    <span className="u">{t("format.unit_hours")}</span>
                    {String(minutes).padStart(2, "0")}
                  </span>
                </>
              );
              const viewing = entry.me ? !viewAs : viewAs?.id === entry.id;
              return (
                <li key={entry.id} className={clsx(entry.me && s.me)}>
                  {entry.me || profile ? (
                    <button
                      type="button"
                      className={clsx(s.row, viewing && s.viewing)}
                      aria-current={viewing ? "true" : undefined}
                      onClick={() => view(entry.me ? null : profile!)}>
                      {content}
                    </button>
                  ) : (
                    <div className={s.row}>{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
          {others.length > 0 && (
            <>
              <h2 className={clsx("cap", s.subtitle)}>{t("community.others")}</h2>
              <ul className={s.list}>
                {others.map((profile) => (
                  <li key={profile.id}>
                    <button
                      type="button"
                      className={clsx(s.row, s.rownorank)}
                      onClick={() => view(profile)}>
                      <Avatar name={profile.username} />
                      <span className={s.texts}>
                        <span className={s.name}>{profile.username}</span>
                        <span className={clsx("tr", s.top)}>
                          {profile.profilePublic
                            ? t("community.plays", { count: profile.plays })
                            : t("community.private_admin")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {affinityEnabled && names.length > 0 && (
            <Link to="/collaborative/affinity" className={s.affinity}>
              <span className={s.affinitytexts}>
                <span className={s.affinitytitle}>{t("nav.affinity")}</span>
                <span className={s.affinitysub}>
                  {t("community.affinity_cta", { names: names.join(", ") })}
                </span>
              </span>
              <CaretRight size={18} aria-hidden />
            </Link>
          )}
        </>
      )}
    </div>
  );
}
