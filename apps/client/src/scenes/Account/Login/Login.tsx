import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Checkbox } from "@mui/material";
import clsx from "clsx";
import Text from "../../../components/Text";
import { SpotifyAttribution } from "../../../components/SpotifyLink";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { getSpotifyLogUrl } from "../../../services/tools";
import s from "../index.module.css";
import { LocalStorage, REMEMBER_ME_KEY } from "../../../services/storage";
import { useNavigate } from "../../../services/hooks/useNavigate";

function formatDuration(t: TFunction, seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 60) {
    return t("login.duration.minutes", { count: minutes });
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0
    ? `${hours}h${rest.toString().padStart(2, "0")}`
    : `${hours}h`;
}

function getLoginErrorMessage(
  t: TFunction,
  error: string,
  retryAfter: string | null,
) {
  switch (error) {
    case "not_registered":
      return t("login.errors.not_registered");
    case "rate_limited": {
      const seconds = Number(retryAfter);
      return Number.isFinite(seconds) && seconds > 0
        ? t("login.errors.rate_limited_for", {
            duration: formatDuration(t, seconds),
          })
        : t("login.errors.rate_limited");
    }
    case "too_many_attempts": {
      const seconds = Math.max(1, Number(retryAfter) || 60);
      return t("login.errors.too_many_attempts", { count: seconds });
    }
    default:
      return t("login.errors.unknown");
  }
}

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const [searchParams] = useSearchParams();
  const loginError = searchParams.get("error");
  const [rememberMe, setRememberMe] = useState(
    LocalStorage.get(REMEMBER_ME_KEY) === "true",
  );

  useEffect(() => {
    if (user) {
      navigate("/");
    } else if (!loginError && LocalStorage.get(REMEMBER_ME_KEY) === "true") {
      // Not after a failed login: it would immediately fail again, forever
      window.location.href = getSpotifyLogUrl();
    }
  }, [navigate, user, loginError]);

  const handleRememberMeClick = async () => {
    const newRememberMe = !rememberMe;
    setRememberMe(newRememberMe);
    if (newRememberMe) {
      LocalStorage.set(REMEMBER_ME_KEY, "true");
    } else {
      LocalStorage.delete(REMEMBER_ME_KEY);
    }
  };

  return (
    <div className={s.root}>
      <Text size="pagetitle" element="h1" className={s.title}>
        {t("login.title")}
      </Text>
      <Text size="big" className={s.welcome}>
        {t("login.welcome")}
      </Text>
      {loginError && (
        <div role="alert" className={s.error}>
          <Text size="normal">
            {getLoginErrorMessage(
              t,
              loginError,
              searchParams.get("retry_after"),
            )}
          </Text>
        </div>
      )}
      <div>
        <a className={s.link} href={getSpotifyLogUrl()}>
          {t("login.button")}
        </a>
      </div>
      <div>
        <button
          type="button"
          className={clsx("no-button", s.rememberMe)}
          onClick={handleRememberMeClick}>
          <Checkbox
            checked={rememberMe}
            disableRipple
            disableTouchRipple
            disableFocusRipple
            classes={{ root: s.check }}
          />
          <Text size="normal">{t("login.remember_me")}</Text>
        </button>
      </div>
      <SpotifyAttribution className={s.attribution} />
    </div>
  );
}
