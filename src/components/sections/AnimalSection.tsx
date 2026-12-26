import { useAtomValue } from "jotai";
import { PawPrintIcon, SproutIcon } from "lucide-react";
import type React from "react";
import { ANIMALS, PATTERN_METHODS } from "../../constants/parameters";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { Section, buttonSecondary } from "../ui/Section";

interface Props {
  controller: SketchController;
}

/** 動物と、模様の作り方を切り替えるタブ */
export const AnimalSection: React.FC<Props> = ({ controller }) => {
  const { animalType, patternMethods } = useAtomValue(
    sketchParametersAtom,
  );
  const patternMethod = patternMethods[animalType];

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
      <div className="flex gap-1.5">
        <div
          role="tablist"
          aria-label="模様の作り方"
          className="flex-1 grid grid-cols-2 rounded border border-gray-300/80 bg-white/50 overflow-hidden"
        >
          {PATTERN_METHODS.map(({ type, label, tooltip }) => {
            const isSelected = type === patternMethod;
            return (
              <button
                type="button"
                role="tab"
                key={type}
                aria-selected={isSelected}
                title={tooltip}
                onClick={() => controller.selectMethod(type)}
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
        <button
          type="button"
          disabled={patternMethod !== "reaction"}
          onClick={controller.restartGrowth}
          title="模様を最初から育て直す"
          aria-label="模様を最初から育て直す"
          className={`${buttonSecondary} w-9`}
        >
          <SproutIcon className="w-4 h-4" />
        </button>
      </div>
    </Section>
  );
};
