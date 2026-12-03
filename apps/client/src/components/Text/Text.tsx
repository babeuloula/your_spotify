import clsx from "clsx";
import React, { HTMLElementType, ReactNode } from "react";
import { HTMLTag, HTMLProps } from "../../services/types";
import s from "./index.module.css";

// Type scale of the design (styles/tokens.css)
const sizes = { small: 13, normal: 15, big: 19, huge: 26, pagetitle: 34 };

export type TextProps<T extends HTMLTag> = HTMLProps<T> & {
  className?: string;
  children: ReactNode;
  element?: T;
  onDark?: boolean;
  noStyle?: boolean;
  size: keyof typeof sizes;
  weight?: "bold";
  greyed?: boolean;
};

export default function Text<T extends HTMLElementType = "span">({
  className,
  children,
  element,
  onDark,
  noStyle,
  size,
  weight,
  greyed,
  ...other
}: TextProps<T>) {
  return React.createElement(
    element ?? "span",
    {
      style: {
        fontSize: sizes[size],
        fontWeight: weight,
        color: greyed ? "var(--text-grey)" : undefined,
      },
      className: clsx(
        noStyle ? undefined : onDark ? s.onDark : s.root,
        className,
      ),
      ...other,
    },
    children,
  );
}
