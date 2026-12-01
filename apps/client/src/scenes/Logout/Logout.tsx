import { CircularProgress } from "@mui/material";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Text from "../../components/Text";
import { api } from "../../services/apis/api";
import { logout } from "../../services/redux/modules/user/reducer";
import { useAppDispatch } from "../../services/redux/tools";
import { LocalStorage, REMEMBER_ME_KEY } from "../../services/storage";
import { useNavigate } from "../../services/hooks/useNavigate";

export default function Logout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  useEffect(() => {
    async function dologout() {
      dispatch(logout());
      try {
        await api.logout();
      } catch (e) {
        console.error(e);
      }
      LocalStorage.delete(REMEMBER_ME_KEY);
      navigate("/login");
    }
    dologout().catch(console.error);
  }, [navigate, dispatch]);

  return (
    <div>
      <Text element="h3" size="big">
        {t("logout.in_progress")}
      </Text>
      <CircularProgress />
    </div>
  );
}
