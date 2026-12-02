import { useState } from "react";
import { Button, CircularProgress } from "@mui/material";
import { Trans, useTranslation } from "react-i18next";
import { startImportFullPrivacy } from "../../../../services/redux/modules/import/thunk";
import Text from "../../../../components/Text";
import { useAppDispatch } from "../../../../services/redux/tools";
import s from "./index.module.css";

interface FullPrivacyProps {
  // null when the value entered is invalid
  minPlayedSeconds: number | null;
}

export default function FullPrivacy({ minPlayedSeconds }: FullPrivacyProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(false);

  const onImport = async () => {
    setLoading(true);
    if (!files) {
      return;
    }
    await dispatch(
      startImportFullPrivacy({ files, minPlayedSeconds: minPlayedSeconds ?? undefined }),
    );
    setLoading(false);
  };

  const wrongFiles = (() => {
    if (!files) {
      return false;
    }
    return Array.from(Array(files.length).keys()).some(
      (i) => {
        const name = files.item(i)?.name ?? "";
        // A zip archive is extracted server-side
        return (
          !name.startsWith("Streaming_History_Audio") &&
          !name.toLowerCase().endsWith(".zip")
        );
      },
    );
  })();

  return (
    <div>
      <Text className={s.import} size="normal">
        <Trans
          i18nKey="settings.importer.full_privacy.description"
          components={{
            code: <code />,
            br: <br />,
            link: (
              <a
                target="_blank"
                href="https://www.spotify.com/account/privacy/"
                rel="noreferrer"
              />
            ),
          }}
        />
      </Text>
      <Text className={s.import} size="normal">
        {t("settings.importer.zip_hint")}
      </Text>
      <label htmlFor="contained-button-file">
        <input
          accept=".json,.zip,application/zip"
          id="contained-button-file"
          multiple
          type="file"
          style={{ display: "none" }}
          onChange={(ev) => setFiles(ev.target.files)}
        />
        <Button component="span">
          {t("settings.importer.full_privacy.select_files")}
        </Button>
      </label>
      {files &&
        Array.from(Array(files.length).keys()).map((i) => (
          <Text key={i} element="div" size="normal">
            {files.item(i)?.name}
          </Text>
        ))}
      {wrongFiles && (
        <Text className={s.alert} size="normal">
          <Trans
            i18nKey="settings.importer.full_privacy.wrong_files"
            components={{ code: <code /> }}
          />
        </Text>
      )}
      {files && !wrongFiles && (
        <Text className={s.noalert} size="normal">
          {t("settings.importer.files_ok")}
        </Text>
      )}
      {files && (
        <div className={s.importButton}>
          {!loading && (
            <Button
              variant="contained"
              disabled={minPlayedSeconds === null}
              onClick={() => onImport()}>
              {t("settings.importer.import")}
            </Button>
          )}
          {loading && <CircularProgress size={16} />}
        </div>
      )}
    </div>
  );
}
