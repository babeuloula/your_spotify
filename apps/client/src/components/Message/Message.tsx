import { Ref, useEffect, useState } from "react";
import { Snackbar, SnackbarCloseReason } from "@mui/material";
import { WarningCircle, X } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { AlertMessage } from "../../services/redux/modules/message/reducer";
import { selectMessage } from "../../services/redux/modules/message/selector";
import s from "./index.module.css";

// Toasts stay 4 s, errors a bit longer
const DURATION_MS = 4000;
const ERROR_DURATION_MS = 6000;

interface ToastProps {
  ref?: Ref<HTMLDivElement>;
  message: string;
  level: AlertMessage["level"];
  onClose: () => void;
}

function Toast({ message, level, onClose, ref }: ToastProps) {
  const { t } = useTranslation();
  const error = level === "error";
  return (
    <div
      ref={ref}
      role={error ? "alert" : "status"}
      className={clsx(s.toast, error && s.error)}>
      {error && <WarningCircle size={20} className={s.icon} aria-hidden />}
      <span className={s.text}>{message}</span>
      <button
        type="button"
        className={s.close}
        aria-label={t("common.close")}
        onClick={onClose}>
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}

/** Toasts above the mini-player (and the tab bar on mobile) */
export default function Message() {
  const message = useSelector(selectMessage);
  const [open, setOpen] = useState(false);

  function onClose(_: unknown, reason?: SnackbarCloseReason) {
    if (reason === "clickaway") {
      return;
    }
    setOpen(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true);
  }, [message]);

  if (!message) {
    return null;
  }

  return (
    <Snackbar
      open={open}
      autoHideDuration={message.level === "error" ? ERROR_DURATION_MS : DURATION_MS}
      onClose={onClose}
      className={s.snackbar}
      anchorOrigin={{ horizontal: "center", vertical: "bottom" }}>
      <Toast
        onClose={() => setOpen(false)}
        level={message.level}
        message={message.message}
      />
    </Snackbar>
  );
}
