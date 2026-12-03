import { ReactNode } from "react";
import { Dialog, Drawer } from "@mui/material";
import { X } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSider } from "../../Layout/useSider";
import s from "./index.module.css";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Visible title, also the accessible name of the sheet */
  title: string;
  /** Close button next to the title */
  closable?: boolean;
  children: ReactNode;
  className?: string;
  /** Larger dialog on desktop (forms, lists) */
  wide?: boolean;
}

/**
 * Modal panel of the design: a bottom sheet on mobile, a centered dialog on
 * desktop.
 */
export default function Sheet({
  open,
  onClose,
  title,
  closable,
  children,
  className,
  wide,
}: SheetProps) {
  const { t } = useTranslation();
  const { siderIsDrawer: mobile } = useSider();

  const header = (
    <div className={s.header}>
      <h2 className={clsx("d", s.title)}>{title}</h2>
      {closable && (
        <button
          type="button"
          className={s.close}
          aria-label={t("intervals.close")}
          onClick={onClose}>
          <X size={22} aria-hidden />
        </button>
      )}
    </div>
  );

  if (mobile) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        slotProps={{
          paper: {
            className: clsx(s.sheet, className),
            role: "dialog",
            "aria-label": title,
          },
        }}>
        <div className={s.grab} aria-hidden="true" />
        {header}
        {children}
      </Drawer>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-label={title}
      slotProps={{
        paper: { className: clsx(s.dialog, wide && s.wide, className) },
      }}>
      {header}
      {children}
    </Dialog>
  );
}

/** Classes of the option rows used inside sheets and menus */
export const sheetClasses = {
  option: s.option,
  optionSelected: s.optionselected,
  optionDetail: s.optiondetail,
  sectionLabel: s.sectionlabel,
};
