import { AnimatePresence, motion } from "framer-motion";
import { useAtom, useAtomValue } from "jotai";
import { XIcon } from "lucide-react";
import type React from "react";
import { SLIDER_GROUPS, getActiveSliders } from "../../constants/sliders";
import {
  isRandomTargetsDrawerOpenAtom,
  randomTargetsAtom,
  sketchParametersAtom,
} from "../../state/sketchStore";
import type {
  RandomTargetKey,
  SketchParameters,
} from "../../types/sketch";
import { buttonSecondary } from "../ui/Section";

interface TargetGroup {
  label: string;
  items: { key: RandomTargetKey; label: string }[];
}

/** 操作パネルと同じ分類・並び順で、ランダム対象の一覧を作る */
const buildTargetGroups = (
  parameters: SketchParameters,
): TargetGroup[] => {
  const sliders = getActiveSliders(parameters);
  return [
    { label: "動物", items: [{ key: "animalType", label: "動物の種類" }] },
    { label: "配色", items: [{ key: "paletteColors", label: "配色" }] },
    ...SLIDER_GROUPS.map(({ group, label }) => ({
      label,
      items: sliders.filter((slider) => slider.group === group),
    })),
  ];
};

/** ランダム対象を選ぶ、パネル右側の引き出し */
export const RandomTargetsDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useAtom(isRandomTargetsDrawerOpenAtom);
  const [targets, setTargets] = useAtom(randomTargetsAtom);
  const parameters = useAtomValue(sketchParametersAtom);
  const groups = buildTargetGroups(parameters);

  /** 表示している対象を、まとめて切り替える */
  const setAll = (isEnabled: boolean) =>
    setTargets((current) => {
      const next = { ...current };
      for (const { items } of groups) {
        for (const { key } of items) next[key] = isEnabled;
      }
      return next;
    });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -20, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 220 }}
          className="w-56 max-h-full bg-white/65 backdrop-blur-xl border border-white/50 rounded-md shadow-2xl flex flex-col text-gray-900 overflow-hidden pointer-events-auto"
        >
          <div className="p-3 border-b border-gray-300/50 flex items-center gap-1.5 bg-white/40">
            <button
              type="button"
              onClick={() => setAll(true)}
              title="すべてをランダム対象にする"
              className={`${buttonSecondary} px-2 py-1`}
            >
              全選択
            </button>
            <button
              type="button"
              onClick={() => setAll(false)}
              title="すべてをランダム対象から外す"
              className={`${buttonSecondary} px-2 py-1`}
            >
              全解除
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="閉じる"
              aria-label="閉じる"
              className="ml-auto text-gray-600 hover:text-gray-900 p-1 rounded hover:bg-gray-200/60 transition cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-3 overflow-y-auto custom-scrollbar">
            {groups.map(({ label: groupLabel, items }) => (
              <fieldset key={groupLabel}>
                <legend className="text-[11px] font-bold text-gray-600 mb-1">
                  {groupLabel}
                </legend>
                {items.map(({ key, label }) => (
                  <label
                    key={key}
                    title={`${label}をランダム対象にする`}
                    className="flex items-center gap-2 px-1 py-1 text-xs cursor-pointer hover:bg-white/60"
                  >
                    <input
                      type="checkbox"
                      checked={targets[key]}
                      onChange={(event) =>
                        setTargets((current) => ({
                          ...current,
                          [key]: event.target.checked,
                        }))
                      }
                      className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
