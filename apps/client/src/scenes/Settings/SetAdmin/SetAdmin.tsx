import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@mui/material";
import SettingLine from "../SettingLine";
import { setAdmin } from "../../../services/redux/modules/admin/thunk";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import TitleCard from "../../../components/TitleCard";
import { alertMessage } from "../../../services/redux/modules/message/reducer";

export default function SetAdmin() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const accounts = useSelector(selectAccounts);

  const doAdmin = async (id: string, status: boolean) => {
    try {
      dispatch(setAdmin({ id, status }));
    } catch (e: any) {
      if (e?.response?.data?.code === "CANNOT_HAVE_ZERO_ADMIN") {
        dispatch(
          alertMessage({
            level: "error",
            message: t("settings.set_admin.zero_admin"),
          }),
        );
      }
      console.error(e);
    }
  };

  return (
    <TitleCard title={t("settings.set_admin.title")}>
      {accounts.map((user) => (
        <SettingLine
          key={user.id}
          left={user.username}
          right={
            <Button onClick={() => doAdmin(user.id, !user.admin)}>
              {user.admin
                ? t("settings.set_admin.unset")
                : t("settings.set_admin.set")}
            </Button>
          }
        />
      ))}
    </TitleCard>
  );
}
