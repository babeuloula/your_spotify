import { useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import s from "../index.module.css";

export default function RegistrationsDisabled() {
  const { t } = useTranslation();

  return (
    <div className={s.root}>
      <Text element="h1" size="pagetitle">
        {t("error.registrations_disabled.title")}
      </Text>
      <Text className={s.explain} size="normal">
        {t("error.registrations_disabled.explain")}
      </Text>
    </div>
  );
}
