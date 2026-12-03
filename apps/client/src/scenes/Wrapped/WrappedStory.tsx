import { Children, ReactNode, useEffect, useRef, useState } from "react";
import { Menu, MenuItem } from "@mui/material";
import { CaretDown, ShareNetwork, X } from "@phosphor-icons/react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { alertMessage } from "../../services/redux/modules/message/reducer";
import { useAppDispatch } from "../../services/redux/tools";
import { useNavigate } from "../../services/hooks/useNavigate";
import s from "./story.module.css";

interface WrappedStoryProps {
  year: number;
  years: number[];
  onYearChange: (year: number) => void;
  children: ReactNode;
}

/**
 * The slides of the Wrapped one at a time, like a story: tap on the right
 * (or →) for the next one, on the left (or ←) for the previous one.
 */
export default function WrappedStory({
  year,
  years,
  onYearChange,
  children,
}: WrappedStoryProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const slides = Children.toArray(children).filter(Boolean);
  const [index, setIndex] = useState(0);
  const yearRef = useRef<HTMLButtonElement>(null);
  const [yearOpen, setYearOpen] = useState(false);
  const count = slides.length;

  const go = (delta: number) =>
    setIndex((current) => Math.min(count - 1, Math.max(0, current + delta)));

  useEffect(() => setIndex(0), [year]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        setIndex((current) => Math.min(count - 1, current + 1));
      } else if (event.key === "ArrowLeft") {
        setIndex((current) => Math.max(0, current - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count]);

  const share = async () => {
    const url = window.location.href;
    const title = t("wrapped.share_title", { year });
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      dispatch(alertMessage({ level: "info", message: t("wrapped.link_copied") }));
    } catch {
      // Share cancelled
    }
  };

  const onTap = (event: React.MouseEvent<HTMLDivElement>) => {
    // Links and buttons of the slide keep working
    if ((event.target as HTMLElement).closest("a, button")) {
      return;
    }
    const { left, width } = event.currentTarget.getBoundingClientRect();
    go(event.clientX - left < width * 0.3 ? -1 : 1);
  };

  return (
    <div className={s.root} role="region" aria-label={t("wrapped.title")}>
      <div
        className={s.progress}
        aria-label={t("wrapped.progress", { current: index + 1, total: count })}>
        {slides.map((_, i) => (
          <span
            // eslint-disable-next-line react/no-array-index-key
            key={i}
            className={clsx(s.segment, i <= index && s.segmentdone)}
          />
        ))}
      </div>
      <div className={s.top}>
        <button
          ref={yearRef}
          type="button"
          className={clsx("cap", s.year)}
          aria-haspopup="menu"
          onClick={() => setYearOpen(true)}>
          {t("wrapped.story_label", { year, current: index + 1, total: count })}
          {years.length > 1 && <CaretDown size={12} aria-hidden />}
        </button>
        <Menu
          anchorEl={yearRef.current}
          open={yearOpen && years.length > 1}
          onClose={() => setYearOpen(false)}>
          {years.map((y) => (
            <MenuItem
              key={y}
              selected={y === year}
              onClick={() => {
                setYearOpen(false);
                onYearChange(y);
              }}>
              {y}
            </MenuItem>
          ))}
        </Menu>
        <button
          type="button"
          className={s.icon}
          aria-label={t("wrapped.close")}
          onClick={() => navigate("/")}>
          <X size={22} aria-hidden />
        </button>
      </div>
      <div className={s.stage} onClick={onTap}>
        <div key={index} className={s.slide}>
          {slides[index]}
        </div>
      </div>
      <div className={s.bottom}>
        <span className={s.hint}>
          {index < count - 1 ? t("wrapped.tap_hint") : t("wrapped.end_hint")}
        </span>
        <button type="button" className={s.share} onClick={share}>
          <ShareNetwork size={18} aria-hidden />
          {t("wrapped.share")}
        </button>
      </div>
    </div>
  );
}
