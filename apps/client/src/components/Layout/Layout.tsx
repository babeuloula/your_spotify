import React, { useState } from "react";
import { Button, Drawer } from "@mui/material";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { setViewAs } from "../../services/redux/modules/user/reducer";
import {
  selectPublicToken,
  selectViewAs,
} from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import PlayerBar from "../PlayerBar";
import Text from "../Text";
import s from "./index.module.css";
import Sider from "./Sider";
import { LayoutContext } from "./LayoutContext";
import { useSider } from "./useSider";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { siderAllowed, siderIsDrawer } = useSider();

  const publicToken = useSelector(selectPublicToken);
  const viewAs = useSelector(selectViewAs);
  const dispatch = useAppDispatch();

  const layoutContextValue = {
    openDrawer: () => setOpen(true),
    closeDrawer: () => setOpen(false),
  };

  return (
    <LayoutContext.Provider value={layoutContextValue}>
      <div className={s.root}>
        {siderAllowed && siderIsDrawer && (
          <Drawer open={open} anchor="left" onClose={() => setOpen(false)}>
            <Sider isDrawer />
          </Drawer>
        )}
        <section className={s.sider}>
          {siderAllowed && !siderIsDrawer && <Sider />}
        </section>
        <section
          className={clsx({
            [s.content]: true,
            [s.contentdrawer]: siderAllowed && !siderIsDrawer,
          })}>
          {publicToken && (
            <div className={s.publictoken}>
              <Text size="normal">{t("layout.viewing_as_guest")}</Text>
            </div>
          )}
          {viewAs && (
            <div className={s.viewas}>
              <Text size="normal">
                {t("community.viewing_as", { username: viewAs.username })}
              </Text>
              <Button size="small" onClick={() => dispatch(setViewAs(null))}>
                {t("community.back_to_mine")}
              </Button>
            </div>
          )}
          {/* Remount the page so its data is fetched again for the new user */}
          <React.Fragment key={viewAs?.id ?? "self"}>
            {children}
          </React.Fragment>
          <PlayerBar withSider={siderAllowed && !siderIsDrawer} />
        </section>
      </div>
    </LayoutContext.Provider>
  );
}
