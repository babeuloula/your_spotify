import React, { ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  IntervalDetail,
  persistIntervalDetail,
} from "../../services/intervals";
import { setDataInterval } from "../../services/redux/modules/user/reducer";
import {
  selectIntervalDetail,
  selectIsPublic,
  selectUser,
} from "../../services/redux/modules/user/selector";
import { intervalDetailToRedux } from "../../services/redux/modules/user/utils";
import { useAppDispatch } from "../../services/redux/tools";
import { IntervalSelector } from "../IntervalSelector";
import { useSider } from "../Layout/useSider";
import s from "./index.module.css";

interface HeaderProps {
  left?: React.ReactNode;
  right?: React.ReactNode;
  title: React.ReactNode;
  /** Shorter title, for the collapsed mobile header */
  tinyTitle?: string;
  /** No longer displayed by the design, kept for the pages not redone yet */
  subtitle?: ReactNode;
  hideInterval?: boolean;
  /** Under the title and the period (tabs...), part of the header */
  below?: React.ReactNode;
}

/** Whether the element is scrolled out of the top of the screen */
function useScrolledOut<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null);
  const [out, setOut] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) {
      setOut(false);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) =>
      setOut(Boolean(entry && !entry.isIntersecting)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  return [ref, out] as const;
}

export default function Header({
  left,
  right,
  title,
  tinyTitle,
  hideInterval,
  below,
}: HeaderProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const intervalDetail = useSelector(selectIntervalDetail);
  const user = useSelector(selectUser);
  const isPublic = useSelector(selectIsPublic);
  const { siderIsDrawer: mobile } = useSider();
  // The collapsed bar replaces the header once the period button is gone
  const [sentinelRef, collapsed] = useScrolledOut<HTMLDivElement>(mobile);

  const changeInterval = (newInterval: IntervalDetail) => {
    dispatch(setDataInterval(intervalDetailToRedux(newInterval)));
    persistIntervalDetail(newInterval);
  };

  const avatar = user && !isPublic && mobile && (
    <Link
      to="/settings/account"
      className={s.avatarlink}
      aria-label={t("header.profile")}>
      <span className={clsx("d", s.avatar)}>
        {user.username.slice(0, 1).toUpperCase()}
      </span>
    </Link>
  );

  return (
    <header className={s.root}>
      <div className={s.titlerow}>
        {left}
        <h1 className={clsx("d", s.title)}>
          {mobile && tinyTitle ? tinyTitle : title}
        </h1>
        {!mobile && !hideInterval && (
          <IntervalSelector
            variant="compact"
            value={intervalDetail}
            onChange={changeInterval}
          />
        )}
        {right && <div className={s.right}>{right}</div>}
        {avatar}
      </div>
      {mobile && !hideInterval && (
        <IntervalSelector
          variant="header"
          value={intervalDetail}
          onChange={changeInterval}
        />
      )}
      <div ref={sentinelRef} aria-hidden="true" />
      {below}
      {collapsed && (
        <div className={s.collapsed}>
          <span className={clsx("d tr", s.collapsedtitle)}>
            {tinyTitle ?? title}
          </span>
          {!hideInterval && (
            <IntervalSelector
              variant="inline"
              value={intervalDetail}
              onChange={changeInterval}
            />
          )}
        </div>
      )}
    </header>
  );
}
