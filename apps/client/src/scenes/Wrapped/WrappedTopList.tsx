import { ReactNode } from "react";

import IdealImage from "../../components/IdealImage";
import Text from "../../components/Text";
import { SpotifyImage } from "../../services/types";

import s from "./index.module.css";

export interface WrappedTopItem {
  key: string;
  images: SpotifyImage[] | null;
  title: ReactNode;
  subtitle?: ReactNode;
  value: string;
}

interface WrappedTopListProps {
  items: WrappedTopItem[];
}

export default function WrappedTopList({ items }: WrappedTopListProps) {
  const [first, ...others] = items;

  if (!first) {
    return null;
  }

  return (
    <div className={s.top}>
      <div className={s.topfirst}>
        <IdealImage images={first.images} size={160} className={s.topcover} />
        <div className={s.topfirsttexts}>
          <div className={s.toprank}>#1</div>
          <Text element="div" size="huge" weight="bold" className="otext">
            {first.title}
          </Text>
          {first.subtitle && (
            <Text element="div" size="normal" greyed className="otext">
              {first.subtitle}
            </Text>
          )}
          <Text element="div" size="normal" className={s.accent}>
            {first.value}
          </Text>
        </div>
      </div>
      <ol className={s.toplist} start={2}>
        {others.map((item, index) => (
          <li key={item.key} className={s.topitem}>
            <span className={s.topitemrank}>{index + 2}</span>
            <IdealImage images={item.images} size={48} />
            <div className={s.topitemtexts}>
              <Text element="div" size="normal" weight="bold" className="otext">
                {item.title}
              </Text>
              {item.subtitle && (
                <Text element="div" size="small" greyed className="otext">
                  {item.subtitle}
                </Text>
              )}
            </div>
            <Text element="div" size="small" className={s.topitemvalue}>
              {item.value}
            </Text>
          </li>
        ))}
      </ol>
    </div>
  );
}
