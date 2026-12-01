import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json";
import fr from "./locales/fr.json";

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
] as const;

const FALLBACK_LANGUAGE = "en";

function getBrowserLanguage() {
  const languages =
    typeof navigator === "undefined"
      ? []
      : [...(navigator.languages ?? []), navigator.language];
  for (const language of languages) {
    const code = language?.split("-")[0]?.toLowerCase();
    if (SUPPORTED_LANGUAGES.some((supported) => supported.code === code)) {
      return code!;
    }
  }
  return FALLBACK_LANGUAGE;
}

/** Resolves a user setting ("default" = browser language) to a language code */
export function resolveLanguage(setting: string | undefined) {
  if (
    setting &&
    SUPPORTED_LANGUAGES.some((supported) => supported.code === setting)
  ) {
    return setting;
  }
  return getBrowserLanguage();
}

export function applyLanguage(setting: string | undefined) {
  const language = resolveLanguage(setting);
  if (i18n.language !== language) {
    i18n.changeLanguage(language).catch(console.error);
  }
  document.documentElement.lang = language;
}

i18n
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, fr: { translation: fr } },
    lng: resolveLanguage("default"),
    fallbackLng: FALLBACK_LANGUAGE,
    interpolation: { escapeValue: false },
  })
  .catch(console.error);

document.documentElement.lang = i18n.language;

export default i18n;
