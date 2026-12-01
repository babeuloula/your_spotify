import { Trans, useTranslation } from "react-i18next";
import Text from "../../../components/Text";
import s from "../index.module.css";
import { getApiEndpoint } from "../../../services/tools";

export default function ApiEndpointSetToFrontend() {
  const { t } = useTranslation();

  return (
    <div className={s.root}>
      <Text element="h1" size="pagetitle">
        {t("error.api_endpoint.title")}
      </Text>
      <Text className={s.explain} size="normal">
        {t("error.api_endpoint.reached_frontend")}
        <p />
        <Trans
          i18nKey="error.api_endpoint.explain"
          values={{ variable: "API_ENDPOINT" }}
          components={{ code: <code /> }}
        />
        <p />
        {t("error.api_endpoint.current_configuration")} <br />
        <code>API_ENDPOINT={getApiEndpoint()}</code>
      </Text>
    </div>
  );
}
