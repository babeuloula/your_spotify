import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Trans, useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { getVersion } from "../../services/redux/modules/settings/thunk";
import { setViewAs } from "../../services/redux/modules/user/reducer";
import {
  selectPublicToken,
  selectViewAs,
} from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import PlayerBar from "../PlayerBar";
import s from "./index.module.css";
import MobileNav from "./MobileNav";
import Sidebar from "./Sidebar";
import { useSider } from "./useSider";

interface LayoutProps {
  children: React.ReactNode;
}

/** Height of an element, kept up to date */
function useHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver(() =>
      setHeight(element.getBoundingClientRect().height),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, height] as const;
}

export default function Layout({ children }: LayoutProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  // Mobile below 900 px: tab bar at the bottom instead of the sidebar
  const { siderAllowed, siderIsDrawer: mobile } = useSider();
  const [dockRef, dockHeight] = useHeight<HTMLDivElement>();

  const publicToken = useSelector(selectPublicToken);
  const viewAs = useSelector(selectViewAs);

  useEffect(() => {
    dispatch(getVersion()).catch(console.error);
  }, [dispatch]);

  const withSidebar = siderAllowed && !mobile;

  // On <html> too: toasts and sheets are rendered outside of the layout
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--dock-height",
      `${siderAllowed ? dockHeight : 0}px`,
    );
  }, [dockHeight, siderAllowed]);

  return (
    <div
      className={clsx(s.root, withSidebar && s.withsidebar)}
      // The end of the page stays reachable above the fixed bottom dock
      style={{ "--dock-height": `${dockHeight}px` } as React.CSSProperties}>
      {withSidebar && <Sidebar />}
      <main className={s.content}>
        {publicToken && (
          <div role="status" className={s.banner}>
            <span className={clsx("tr", s.bannertext)}>
              {t("layout.viewing_as_guest")}
            </span>
          </div>
        )}
        {viewAs && (
          <div role="status" className={s.banner}>
            <span className={clsx("tr", s.bannertext)}>
              <Trans
                i18nKey="community.viewing_profile"
                values={{ username: viewAs.username }}
                components={{ strong: <strong /> }}
              />
            </span>
            <button
              type="button"
              className={s.bannerbutton}
              onClick={() => dispatch(setViewAs(null))}>
              {t("community.my_profile")}
            </button>
          </div>
        )}
        {/* Remount the page so its data is fetched again for the new user */}
        <React.Fragment key={viewAs?.id ?? "self"}>{children}</React.Fragment>
      </main>
      {siderAllowed && (
        <div ref={dockRef} className={s.dock}>
          <PlayerBar />
          {mobile && <MobileNav />}
        </div>
      )}
    </div>
  );
}
