import { useAtomValue } from "jotai";
import { PawPrintIcon } from "lucide-react";
import type React from "react";
import { ANIMALS } from "../../constants/parameters";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { Section } from "../ui/Section";

interface Props {
  controller: SketchController;
}

/** 動物を切り替えるタブ */
export const AnimalSection: React.FC<Props> = ({ controller }) => {
  const { animalType } = useAtomValue(sketchParametersAtom);

  return (
    <Section
      icon={<PawPrintIcon className="w-4 h-4 text-gray-700" />}
      title="動物"
    >
      <div
        role="tablist"
        className="grid grid-cols-4 rounded border border-gray-300/80 bg-white/50 overflow-hidden"
      >
        {ANIMALS.map(({ type, label }) => {
          const isSelected = type === animalType;
          return (
            <button
              type="button"
              role="tab"
              key={type}
              aria-selected={isSelected}
              title={`${label}の模様を表示する`}
              onClick={() => controller.selectAnimal(type)}
              className={`py-2 text-xs font-bold cursor-pointer transition ${
                isSelected
                  ? "bg-gray-900/90 text-white"
                  : "text-gray-700 hover:bg-white/90"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </Section>
  );
};
