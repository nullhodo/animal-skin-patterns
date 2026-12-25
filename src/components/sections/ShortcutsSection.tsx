import { KeyboardIcon } from "lucide-react";
import type React from "react";
import { Keycap } from "../ui/Keycap";
import { Section } from "../ui/Section";

const SHORTCUTS: readonly { keys: string[]; label: string }[] = [
  { keys: ["Space"], label: "ランダム" },
  { keys: ["H"], label: "パネル開閉" },
  { keys: ["Z"], label: "元に戻す" },
  { keys: ["Y"], label: "やり直す" },
  { keys: ["R"], label: "録画開始" },
  { keys: ["S"], label: "録画停止" },
  { keys: ["P"], label: "画像を保存" },
  { keys: ["D"], label: "デバッグ" },
];

/** ショートカットの一覧 */
export const ShortcutsSection: React.FC = () => (
  <Section
    icon={<KeyboardIcon className="w-4 h-4 text-gray-700" />}
    title="ショートカット"
  >
    <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-[11px] text-gray-700">
      {SHORTCUTS.map(({ keys, label }) => (
        <div
          key={label}
          className="flex items-center justify-between gap-2"
        >
          <span>{label}</span>
          {keys.map((key) => (
            <Keycap key={key}>{key}</Keycap>
          ))}
        </div>
      ))}
    </div>
  </Section>
);
