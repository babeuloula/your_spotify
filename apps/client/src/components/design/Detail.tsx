// Building blocks of the detail pages (artist, album, song)
import { ReactNode } from "react";
import { CaretLeft, SpotifyLogo } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  IntervalDetail,
  persistIntervalDetail,
} from "../../services/intervals";
import { setDataInterval } from "../../services/redux/modules/user/reducer";
import { selectIntervalDetail } from "../../services/redux/modules/user/selector";
import { intervalDetailToRedux } from "../../services/redux/modules/user/utils";
import { useAppDispatch } from "../../services/redux/tools";
import { IntervalSelector } from "../IntervalSelector";
import s from "./detail.module.css";

export const detailClasses = s;

interface TopBarProps {
  back: { to: string; label: string };
  /** The page follows the selected period */
  withPeriod?: boolean;
}

/** Sticky bar: back link and, if the page follows it, the period */
export function DetailTopBar({ back, withPeriod }: TopBarProps) {
  const dispatch = useAppDispatch();
  const intervalDetail = useSelector(selectIntervalDetail);
  const changeInterval = (detail: IntervalDetail) => {
    dispatch(setDataInterval(intervalDetailToRedux(detail)));
    persistIntervalDetail(detail);
  };
  return (
    <div className={s.topbar}>
      <Link to={back.to} className={s.back}>
        <CaretLeft size={20} aria-hidden />
        {back.label}
      </Link>
      {withPeriod && (
        <IntervalSelector
          variant="inline"
          value={intervalDetail}
          onChange={changeInterval}
        />
      )}
    </div>
  );
}

/** Photo band (artists) or square cover on a band (albums, songs) */
export function DetailHero({ image, square }: { image: string; square?: boolean }) {
  if (square) {
    return (
      <div className={s.squareband} aria-hidden="true">
        <span
          className={s.square}
          style={{ backgroundImage: `url("${image}")` }}
        />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={s.hero}
      style={{ backgroundImage: `url("${image}")` }}
    />
  );
}

interface IdentityProps {
  cap?: ReactNode;
  name: ReactNode;
  /** Under the name (artists of a song...) */
  sub?: ReactNode;
  spotify: { type: "artist" | "album" | "track"; id: string };
  /** Next to "Open in Spotify" (menu...) */
  actions?: ReactNode;
  /** Smaller name, for long album and song titles */
  compact?: boolean;
}

export function DetailIdentity({
  cap,
  name,
  sub,
  spotify,
  actions,
  compact,
}: IdentityProps) {
  const { t } = useTranslation();
  return (
    <section className={s.identity}>
      {cap && <span className="cap">{cap}</span>}
      <h1 className={clsx("d", s.name, compact && s.namecompact)}>{name}</h1>
      {sub && <span className={s.sub}>{sub}</span>}
      <div className={s.buttons}>
        <a
          className={s.pill}
          href={`https://open.spotify.com/${spotify.type}/${spotify.id}`}
          target="_blank"
          rel="noreferrer">
          <SpotifyLogo size={20} weight="fill" aria-hidden />
          {t("artist.open_spotify")}
        </a>
        {actions}
      </div>
    </section>
  );
}

export interface Fact {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}

export function DetailFacts({ facts }: { facts: Fact[] }) {
  return (
    <dl className={s.facts}>
      {facts.map((fact) => (
        <div key={fact.label} className={s.fact}>
          <dt className="cap">{fact.label}</dt>
          <dd className="tn">
            {fact.value}
            {fact.detail && (
              <>
                <br />
                <span className={s.factdetail}>{fact.detail}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface RankingProps {
  label: string;
  /** Unranked when null */
  rank: number | null;
  /** At the right of the rank: "out of 30 artists", evolution... */
  side?: ReactNode;
  /** Shown instead of the rank when unranked */
  unranked?: ReactNode;
  figures: { label: string; value: ReactNode }[];
  children?: ReactNode;
}

/** Big rank and up to three figures under it */
export function DetailRanking({
  label,
  rank,
  side,
  unranked,
  figures,
  children,
}: RankingProps) {
  const { t } = useTranslation();
  return (
    <section aria-label={label} className={s.ranking}>
      {rank !== null ? (
        <div className={s.rankrow}>
          <span className={s.figure}>
            <span className="cap">{t("artist.rank")}</span>
            <span className={clsx("d", s.rankvalue)}>
              <span className={clsx("u", s.rankunit)}>
                {t("artist.rank_prefix")}
              </span>
              {rank}
            </span>
          </span>
          {side && <span className={clsx("tn", s.rankof)}>{side}</span>}
        </div>
      ) : (
        <p className={s.notlistened}>{unranked}</p>
      )}
      {figures.length > 0 && (
        <div className={s.triple}>
          {figures.map((figure) => (
            <span key={figure.label} className={s.figure}>
              <span className="cap">{figure.label}</span>
              <span className={clsx("d", s.mid)}>{figure.value}</span>
            </span>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
