import type React from "react";

interface Props {
  children: string;
  /** 黒いボタンの上に置くとき */
  isInverted?: boolean;
}

/** ショートカットをキーの形で示す */
export const Keycap: React.FC<Props> = ({ children, isInverted }) => (
  <kbd
    className={`inline-flex items-center justify-center min-w-[18px] px-1.5 py-0.5 rounded-sm border border-b-2 font-mono text-[10px] leading-none ${
      isInverted
        ? "border-white/40 bg-white/15 text-white"
        : "border-gray-300 bg-white/80 text-gray-800"
    }`}
  >
    {children}
  </kbd>
);
