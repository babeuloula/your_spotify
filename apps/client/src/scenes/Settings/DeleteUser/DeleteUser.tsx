import { Button } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Dialog from "../../../components/Dialog";
import LoadingButton from "../../../components/LoadingButton";
import TitleCard from "../../../components/TitleCard";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import { deleteUser } from "../../../services/redux/modules/admin/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import s from "./index.module.css";

export default function DeleteUser() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const accounts = useSelector(selectAccounts);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [beingDeleted, setBeingDeleted] = useState<string | null>(null);

  const askDelete = (id: string) => {
    setBeingDeleted(id);
    setOpen(true);
  };

  const doDelete = async () => {
    if (!beingDeleted) {
      return;
    }
    setLoading(true);
    await dispatch(deleteUser({ id: beingDeleted }));
    setLoading(false);
    setOpen(false);
  };

  return (
    <TitleCard title={t("settings.delete_user.title")}>
      <Dialog
        title={t("settings.delete_user.dialog_title")}
        onClose={() => setOpen(false)}
        open={open}>
        {t("settings.delete_user.dialog_content")}
        <div className={s.button}>
          <LoadingButton
            loading={loading}
            onClick={doDelete}
            color="error"
            variant="contained">
            {t("settings.delete_user.confirm")}
          </LoadingButton>
        </div>
      </Dialog>
      {accounts.map((user) => (
        <SettingLine
          key={user.id}
          left={user.username}
          right={
            <Button onClick={() => askDelete(user.id)}>
              {t("settings.delete_user.delete")}
            </Button>
          }
        />
      ))}
    </TitleCard>
  );
}
