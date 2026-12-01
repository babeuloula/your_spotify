import { Button, Checkbox, MenuItem, Select } from "@mui/material";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { AdminAccount } from "../../../services/redux/modules/admin/reducer";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import { CollaborativeMode } from "../../../services/types";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { IntervalSelector } from "../../../components/IntervalSelector";
import Text from "../../../components/Text";
import {
  detailIntervalToQuery,
  IntervalDetail,
  presetIntervals,
} from "../../../services/intervals";
import { useNavigateAndSearch } from "../../../services/hooks/hooks";
import Header from "../../../components/Header";
import { AFFINITY_PREFIX } from "./types";
import s from "./index.module.css";
import { ITooltip } from "../../../components/iTooltip/iTooltip";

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

  const content = (
    <div>
      <p>
        <Trans
          i18nKey="affinity.help.intro"
          components={{ strong: <strong /> }}
        />
      </p>
      <ul>
        <li>
          <Trans
            i18nKey="affinity.help.average"
            components={{ strong: <strong /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="affinity.help.minima"
            components={{ strong: <strong /> }}
          />
        </li>
      </ul>
      <p>{t("affinity.help.conclusion")}</p>
    </div>
  );

  return (
    <div className={s.root}>
      <Header
        hideInterval
        title={
          <div className={s.title}>
            {t("affinity.title")} <ITooltip content={content} />
          </div>
        }
        subtitle={t("affinity.subtitle")}
      />
      <div className={s.content}>
        <div>
          <div className={s.accountselection}>
            <Text element="h2" className={s.section} size="big">
              {t("affinity.users")}
            </Text>
            {accounts.map((account) => (
              <button
                type="button"
                key={account.id}
                className={s.account}
                onClick={() => add(account)}>
                <Text size="normal">{account.username}</Text>
                <Checkbox
                  checked={ids.has(account.id) || account.id === user?._id}
                  disabled={account.id === user?._id}
                  disableRipple
                  disableTouchRipple
                  disableFocusRipple
                />
              </button>
            ))}
          </div>
          <div className={s.modeselection}>
            <Text element="h2" className={s.section} size="big">
              {t("affinity.mode")}
            </Text>
            <Select
              variant="standard"
              value={mode}
              onChange={(ev) => setMode(ev.target.value as CollaborativeMode)}>
              <MenuItem value={CollaborativeMode.MINIMA}>
                {t("affinity.modes.minima")}
              </MenuItem>
              <MenuItem value={CollaborativeMode.AVERAGE}>
                {t("affinity.modes.average")}
              </MenuItem>
            </Select>
          </div>
          <div className={s.typeselection}>
            <Text element="h2" className={s.section} size="big">
              {t("affinity.type")}
            </Text>
            <Select
              variant="standard"
              value={statType}
              onChange={(ev) => setStatType(ev.target.value)}>
              <MenuItem value="songs">{t("affinity.types.songs")}</MenuItem>
              <MenuItem value="albums">{t("affinity.types.albums")}</MenuItem>
              <MenuItem value="artists">
                {t("affinity.types.artists")}
              </MenuItem>
            </Select>
          </div>
          <div className={s.timeselection}>
            <Text element="h2" className={s.section} size="big">
              {t("affinity.interval")}
            </Text>
            <IntervalSelector
              forceTiny
              value={dataInterval}
              onChange={setDataInterval}
              selectType="standard"
            />
          </div>
          <Button
            onClick={compute}
            variant="contained"
            disabled={ids.size === 0}>
            {t("affinity.compute")}
          </Button>
        </div>
      </div>
    </div>
  );
}
