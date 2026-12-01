import { Button } from "@mui/material";
import { Trans, useTranslation } from "react-i18next";
import { CopyToClipboard } from "react-copy-to-clipboard";
import { useSelector } from "react-redux";
import Text from "../../../components/Text";
import TitleCard from "../../../components/TitleCard";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { selectUser } from "../../../services/redux/modules/user/selector";
import {
  deletePublicToken,
  generateNewPublicToken,
} from "../../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import { getBasePath } from "../../../services/tools";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

export default function PublicToken() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const location = `${window.location.origin}${getBasePath()}`;

  const generate = () => {
    dispatch(generateNewPublicToken());
  };

  const deleteToken = () => {
    dispatch(deletePublicToken());
  };

  const onCopy = () => {
    dispatch(
      alertMessage({
        level: "info",
        message: t("settings.public_token.copied"),
      }),
    );
  };

  if (!user) {
    return null;
  }

  const link = `${location}/?token=${user.publicToken}`;

  return (
    <TitleCard title={t("settings.public_token.title")}>
      <Text element="div" className={s.disclaimer} size="normal">
        <Trans
          i18nKey="settings.public_token.disclaimer"
          components={{ code: <code /> }}
        />
      </Text>
      <SettingLine
        left={t("settings.public_token.your_token")}
        right={
          user.publicToken ? (
            <CopyToClipboard text={link} onCopy={onCopy}>
              <div className={s.link}>
                <Text element="div" size="normal">
                  {link}
                </Text>
              </div>
            </CopyToClipboard>
          ) : (
            t("settings.public_token.none")
          )
        }
      />
      <SettingLine
        left={t("settings.public_token.regenerate")}
        right={
          <div className={s.row}>
            <Button onClick={generate}>
              {t("settings.public_token.generate")}
            </Button>
            <Button onClick={deleteToken}>
              {t("settings.public_token.delete")}
            </Button>
          </div>
        }
      />
    </TitleCard>
  );
}
