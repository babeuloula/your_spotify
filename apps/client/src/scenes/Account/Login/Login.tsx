import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Checkbox } from "@mui/material";
import clsx from "clsx";
import { SpotifyLogo } from "@phosphor-icons/react";
import { applyLanguage, SUPPORTED_LANGUAGES } from "../../../services/i18n";
import { SpotifyAttribution } from "../../../components/SpotifyLink";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { getSpotifyLogUrl } from "../../../services/tools";
import s from "../index.module.css";
import { LocalStorage, REMEMBER_ME_KEY } from "../../../services/storage";
import { useNavigate } from "../../../services/hooks/useNavigate";

// Decorative ranking (invented names)
const EXAMPLE = [
  { name: "Black Forge", plays: 142 },
  { name: "Silver Tide", plays: 98 },
  { name: "Haute Brume", plays: 91 },
];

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

  // Through t so that it follows the language changes
  const otherLanguage = SUPPORTED_LANGUAGES.find(
    (language) => language.code === t("login.other_language"),
  );

  return (
    <main className={s.root}>
      <span className={clsx("d", s.brand)}>your_spotify</span>
      <div className={s.hero}>
        <h1 className={clsx("d", s.title)}>{t("login.headline")}</h1>
        <p className={s.welcome}>{t("login.tagline")}</p>
      </div>
      <ol aria-label={t("login.example_label")} className={s.example}>
        {EXAMPLE.map((item, index) => (
          <li key={item.name}>
            <span className={clsx("d", s.rank)}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className={s.exname}>{item.name}</span>
            <span className={clsx("tn", s.excount)}>
              {t("login.example_plays", { count: item.plays })}
            </span>
          </li>
        ))}
      </ol>
      {loginError && (
        <div role="alert" className={s.error}>
          {getLoginErrorMessage(t, loginError, searchParams.get("retry_after"))}
        </div>
      )}
      <a className={s.link} href={getSpotifyLogUrl()}>
        <SpotifyLogo size={22} weight="fill" aria-hidden />
        {t("login.button")}
      </a>
      <p className={s.notice}>{t("login.notice")}</p>
      <div className={s.footer}>
        <label className={s.rememberMe}>
          <Checkbox
            checked={rememberMe}
            onChange={handleRememberMeClick}
            size="small"
          />
          {t("login.remember_me")}
        </label>
        {otherLanguage && (
          <button
            type="button"
            lang={otherLanguage.code}
            className={s.language}
            onClick={() => applyLanguage(otherLanguage.code)}>
            {otherLanguage.name}
          </button>
        )}
      </div>
      <SpotifyAttribution className={s.attribution} />
    </main>
  );
}
