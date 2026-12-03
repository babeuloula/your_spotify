import { useTranslation } from "react-i18next";
import Header from "../../components/Header";
import History from "../../components/History";

/** Full listening history, with selection and deletion */
export default function HistoryPage() {
  const { t } = useTranslation();
  return (
    <div>
      <Header title={t("history_page.title")} />
      <History />
    </div>
  );
}
