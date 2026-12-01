import { CircularProgress } from "@mui/material";
import { Trans, useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useParams, useSearchParams } from "react-router-dom";
import Header from "../../../../components/Header";
import IdealImage from "../../../../components/IdealImage";
import InlineArtist from "../../../../components/InlineArtist";
import Text from "../../../../components/Text";
import { api } from "../../../../services/apis/api";
import { intervalToDisplay } from "../../../../services/date";
import { useAPI } from "../../../../services/hooks/hooks";
import { useOldestListenedAtFromUsers } from "../../../../services/intervals";
import { AdminAccount } from "../../../../services/redux/modules/admin/reducer";
import { selectAccounts } from "../../../../services/redux/modules/admin/selector";
import { selectUser } from "../../../../services/redux/modules/user/selector";
import { CollaborativeMode } from "../../../../services/types";
import { AFFINITY_PREFIX } from "../types";
import s from "./index.module.css";

export default function Albums() {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const accounts = useSelector(selectAccounts);
  const { mode } = useParams();
  const [query] = useSearchParams();

  const idsQuery = query.get("ids");

  const ids = idsQuery?.split(",") ?? [];
  const {
    interval: { start, end },
  } = useOldestListenedAtFromUsers(ids, AFFINITY_PREFIX);

  const result = useAPI(
    api.collaborativeBestAlbums,
    ids,
    start,
    end,
    mode as CollaborativeMode,
  );

  if (!result || !user) {
    return (
      <div className={s.loading}>
        <CircularProgress size={18} />
        <Text element="div" size="normal">
          {t("affinity.loading")}
        </Text>
      </div>
    );
  }

  const accountsDict = accounts.reduce<Record<string, AdminAccount>>(
    (acc, curr) => {
      acc[curr.id] = curr;
      return acc;
    },
    {},
  );
  const realIds = [user._id, ...ids];

  return (
    <div>
      <Header
        title={t("affinity.results.title_album")}
        subtitle={t("affinity.results.subtitle", {
          users: realIds.map((id) => accountsDict[id]?.username).join(", "),
          mode: t(`affinity.modes.${mode}`),
          interval: intervalToDisplay(start, end),
        })}
        hideInterval
      />
      <div className={s.content}>
        {result?.map((res, index) => {
          const listened = realIds.map((id) => res[id]);

          let maxIndex = 0;
          let max = 0;
          for (let i = 0; i < listened.length; i += 1) {
            const value = listened[i]!;
            if (value > max) {
              maxIndex = i;
              max = value;
            }
          }

          return (
            <div key={res.album.id} className={s.album}>
              <Text element="strong" className={s.ranking} size="normal">
                #{index + 1}
              </Text>
              <IdealImage
                alt="cover"
                images={res.album.images}
                size={48}
                className={s.albumimage}
              />
              <div className={s.albumname}>
                <Text element="div" size="normal">
                  {res.album.name}
                </Text>
                <Text className={s.artist} size="normal">
                  <InlineArtist artist={res.artist} size="normal" />
                </Text>
              </div>
              <div className={s.enjoyed}>
                <Text size="normal">
                  <Trans
                    i18nKey="affinity.results.most_enjoyed_by"
                    values={{
                      name: accountsDict[realIds[maxIndex] ?? -1]?.username,
                    }}
                    components={{ strong: <strong /> }}
                  />
                </Text>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
