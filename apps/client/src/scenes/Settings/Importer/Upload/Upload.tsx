import { useState } from "react";
import { Button, CircularProgress } from "@mui/material";
import { Trans, useTranslation } from "react-i18next";
import { startImport } from "../../../../services/redux/modules/import/thunk";
import Text from "../../../../components/Text";
import { useAppDispatch } from "../../../../services/redux/tools";
import s from "./index.module.css";

interface UploadProps {
  // null when the value entered is invalid
  minPlayedSeconds: number | null;
}

// Account data (StreamingHistory0.json, StreamingHistory_music_0.json),
// extended streaming history (Streaming_History_Audio_2020.json) or the zip
// archive sent by Spotify, extracted server-side. The kind of export is
// detected by the server.
function looksLikeHistoryFile(name: string) {
  return (
    name.startsWith("StreamingHistory") ||
    name.startsWith("Streaming_History_Audio") ||
    name.toLowerCase().endsWith(".zip")
  );
}

export default function Upload({ minPlayedSeconds }: UploadProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(false);

  const onImport = async () => {
    if (!files) {
      return;
    }
    setLoading(true);
    await dispatch(
      startImport({ files, minPlayedSeconds: minPlayedSeconds ?? undefined }),
    );
    setLoading(false);
  };

  const wrongFiles =
    files !== null &&
    Array.from(files).some((file) => !looksLikeHistoryFile(file.name));

  return (
    <div>
      <Text className={s.import} size="normal">
        <Trans
          i18nKey="settings.importer.upload.description"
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
          {t("settings.importer.upload.select_files")}
        </Button>
      </label>
      {files &&
        Array.from(files).map((file, i) => (
          <Text key={i} element="div" size="normal">
            {file.name}
          </Text>
        ))}
      {wrongFiles && (
        <Text className={s.alert} size="normal">
          <Trans
            i18nKey="settings.importer.upload.wrong_files"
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
