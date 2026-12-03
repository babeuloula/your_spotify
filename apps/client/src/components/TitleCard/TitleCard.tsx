import { createContext, useContext } from "react";
import clsx from "clsx";
import Text from "../Text";
import s from "./index.module.css";
import { ITooltip } from "../iTooltip/iTooltip";

interface TitleCardProps {
  className?: string;
  contentClassName?: string;
  title: string;
  children: React.ReactNode;
  fade?: boolean;
  right?: React.ReactNode;
  noPadding?: boolean;
  noBorder?: boolean;
  info?: string;
}

/**
 * Inside a sheet, the card has no frame nor title: the sheet shows them
 */
export const BareCardContext = createContext(false);

export default function TitleCard({
  className,
  contentClassName,
  title,
  children,
  fade,
  right,
  noPadding,
  noBorder,
  info,
}: TitleCardProps) {
  const bare = useContext(BareCardContext);
  if (bare) {
    return (
      <div className={clsx(s.bare, contentClassName)}>
        {right && <div className={s.bareright}>{right}</div>}
        {children}
      </div>
    );
  }
  return (
    <div className={clsx(s.root, className, { [s.noborder]: noBorder })}>
      <div className={clsx(s.container, { [s.nopadding]: noPadding })}>
        <div className={s.title}>
          <div className={s.left}>
            <Text element="h3" size="big">
              {title}
            </Text>
            <ITooltip content={info} />
          </div>
          <div>{right}</div>
        </div>
        <div className={clsx(s.content, { fade }, contentClassName)}>
          {children}
        </div>
      </div>
    </div>
  );
}
