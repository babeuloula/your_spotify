import { Checkbox } from "@mui/material";
import clsx from "clsx";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { AdminAccount } from "../../../services/redux/modules/admin/reducer";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import { CollaborativeMode } from "../../../services/types";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { IntervalSelector } from "../../../components/IntervalSelector";
import {
  detailIntervalToQuery,
  IntervalDetail,
  presetIntervals,
} from "../../../services/intervals";
import { useNavigateAndSearch } from "../../../services/hooks/hooks";
import Header from "../../../components/Header";
import { AFFINITY_PREFIX } from "./types";
import s from "./index.module.css";

export default function Affinity() {
  const { t } = useTranslation();
  const navigate = useNavigateAndSearch();
  const user = useSelector(selectUser);
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState(CollaborativeMode.MINIMA);
  const [statType, setStatType] = useState("songs");
  const [dataInterval, setDataInterval] = useState<IntervalDetail>(
    presetIntervals[1],
  );
  const accounts = useSelector(selectAccounts);

  const add = (account: AdminAccount) => {
    const newSet = new Set(ids);
    if (newSet.has(account.id)) {
      newSet.delete(account.id);
    } else {
      newSet.add(account.id);
    }
    setIds(newSet);
  };

  const compute = () => {
    navigate(`/collaborative/top/${statType}/${mode}`, {
      ids: Array.from(ids).join(","),
      ...detailIntervalToQuery(dataInterval, AFFINITY_PREFIX),
    });
  };

  const modes = [CollaborativeMode.MINIMA, CollaborativeMode.AVERAGE];
  const types = ["songs", "albums", "artists"];

  return (
    <div>
      <Header hideInterval title={t("affinity.title")} />
      <p className={s.intro}>{t("affinity.subtitle")}</p>
      <section className={s.group}>
        <h2 className={clsx("cap", s.grouptitle)}>{t("affinity.users")}</h2>
        {accounts.map((account) => {
          const me = account.id === user?._id;
          return (
            <label key={account.id} className={s.row}>
              <span className={s.name}>{account.username}</span>
              <Checkbox
                checked={ids.has(account.id) || me}
                disabled={me}
                onChange={() => add(account)}
              />
            </label>
          );
        })}
      </section>
      <section className={s.group}>
        <h2 className={clsx("cap", s.grouptitle)}>{t("affinity.mode")}</h2>
        <div className={s.block}>
          <div role="radiogroup" aria-label={t("affinity.mode")} className={s.segmented}>
            {modes.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                className={clsx(s.segment, mode === value && s.segmenton)}
                onClick={() => setMode(value)}>
                {t(`affinity.modes.${value}`)}
              </button>
            ))}
          </div>
          <p className={s.help}>
            <Trans
              i18nKey={
                mode === CollaborativeMode.MINIMA
                  ? "affinity.help.minima"
                  : "affinity.help.average"
              }
              components={{ strong: <strong /> }}
            />
          </p>
        </div>
      </section>
      <section className={s.group}>
        <h2 className={clsx("cap", s.grouptitle)}>{t("affinity.type")}</h2>
        <div className={s.block}>
          <div role="radiogroup" aria-label={t("affinity.type")} className={s.segmented}>
            {types.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={statType === value}
                className={clsx(s.segment, statType === value && s.segmenton)}
                onClick={() => setStatType(value)}>
                {t(`affinity.types.${value}`)}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className={s.group}>
        <h2 className={clsx("cap", s.grouptitle)}>{t("affinity.interval")}</h2>
        <div className={s.block}>
          <IntervalSelector
            variant="compact"
            value={dataInterval}
            onChange={setDataInterval}
          />
        </div>
      </section>
      <div className={s.actions}>
        <button
          type="button"
          className={s.primary}
          onClick={compute}
          disabled={ids.size === 0}>
          {t("affinity.compute")}
        </button>
      </div>
    </div>
  );
}
