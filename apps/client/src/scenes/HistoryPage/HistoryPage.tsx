import { useTranslation } from "react-i18next";
import Header from "../../components/Header";
import History from "../../components/History";
import s from "./index.module.css";

/** Full listening history, with selection and deletion */
export default function HistoryPage() {
  const { t } = useTranslation();
  return (
    <div>
      <Header title={t("history_page.title")} />
      <div className={s.content}>
        <History />
      </div>
    </div>
  );
}
