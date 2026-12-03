import { ReactNode, useRef, useState } from "react";
import { Menu, MenuItem } from "@mui/material";
import { CaretDown, CaretUp, Check } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import Header from "../../components/Header";
import { useSider } from "../../components/Layout/useSider";
import { DEFAULT_ITEMS_TO_LOAD, TopOrder } from "../../services/apis/api";
import s from "./TopsPage.module.css";

const TABS = [
  { to: "/top/songs", labelKey: "nav.songs" },
  { to: "/top/artists", labelKey: "nav.artists" },
  { to: "/top/albums", labelKey: "nav.albums" },
  { to: "/top/genres", labelKey: "nav.genres" },
  { to: "/top/playlists", labelKey: "nav.playlists" },
];

/** Rankings tabs, scrolled horizontally (mobile) */
function TopsTabs() {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  return (
    <nav className={s.tabs} aria-label={t("tops.tabs")}>
      {TABS.map((tab) => {
        const selected = pathname === tab.to;
        return (
          <Link
            key={tab.to}
            // Keeps the order and the shared link token
            to={`${tab.to}${search}`}
            className={clsx(s.tab, selected && s.tabselected)}
            aria-current={selected ? "page" : undefined}>
            {t(tab.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}

interface SortButtonProps {
  value: TopOrder;
  onChange: (order: TopOrder) => void;
}

function SortButton({ value, onChange }: SortButtonProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const Caret = value === "asc" ? CaretUp : CaretDown;
  const choose = (order: TopOrder) => {
    onChange(order);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={s.sort}
        aria-haspopup="menu"
        aria-label={t("tops.order.label")}
        onClick={() => setOpen(true)}>
        {t("tops.sort_plays")}
        <Caret size={14} weight="bold" aria-hidden />
      </button>
      <Menu
        anchorEl={ref.current}
        open={open}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}>
        {(["desc", "asc"] as const).map((order) => (
          <MenuItem
            key={order}
            selected={value === order}
            onClick={() => choose(order)}
            className={s.sortitem}>
            {t(`tops.order.${order}`)}
            {value === order && <Check size={16} weight="bold" aria-hidden />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

interface TopsPageProps {
  /** Desktop title ("Top songs"); "Tops" on mobile, with the tabs */
  title: string;
  summary?: ReactNode;
  order?: { value: TopOrder; onChange: (order: TopOrder) => void };
  /** Next to the sort (create a playlist...) */
  actions?: ReactNode;
  /** Under the summary (notices...) */
  notice?: ReactNode;
  loading: boolean;
  empty?: ReactNode;
  hasMore: boolean;
  onNext: () => void;
  children: ReactNode;
}

export default function TopsPage({
  title,
  summary,
  order,
  actions,
  notice,
  loading,
  empty,
  hasMore,
  onNext,
  children,
}: TopsPageProps) {
  const { t } = useTranslation();
  const { siderIsDrawer: mobile } = useSider();

  return (
    <div>
      <Header
        title={title}
        tinyTitle={t("tops.title")}
        below={mobile ? <TopsTabs /> : undefined}
      />
      <div className={s.summary}>
        <span className={clsx("tn", s.summarytext)}>{summary}</span>
        <span className={s.summaryactions}>
          {actions}
          {order && <SortButton value={order.value} onChange={order.onChange} />}
        </span>
      </div>
      {notice && <p className={s.notice}>{notice}</p>}
      <ol className={s.list}>{children}</ol>
      {loading && (
        <div className={s.loading} aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className={clsx("sk", s.skrow)} />
          ))}
        </div>
      )}
      {!loading && empty}
      {hasMore && !loading && (
        <div className={s.more}>
          <button
            type="button"
            className={s.morebutton}
            onClick={() => onNext()}>
            {t("tops.show_next", { count: DEFAULT_ITEMS_TO_LOAD })}
          </button>
        </div>
      )}
    </div>
  );
}
