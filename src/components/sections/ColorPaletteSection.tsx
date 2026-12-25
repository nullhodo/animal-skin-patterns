import { useAtomValue } from "jotai";
import {
  CheckIcon,
  ChevronDownIcon,
  DicesIcon,
  PaletteIcon,
  ShuffleIcon,
  WandSparklesIcon,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { ANIMALS } from "../../constants/parameters";
import { getPaletteBandGradient } from "../../core/palette";
import type { SketchController } from "../../hooks/useSketchController";
import {
  palettesAtom,
  sketchParametersAtom,
} from "../../state/sketchStore";
import type { ColorRole } from "../../types/sketch";
import { RangeSlider } from "../ui/RangeSlider";
import { Section, buttonSecondary } from "../ui/Section";

interface Props {
  controller: SketchController;
}

const COLOR_ROLES: readonly ColorRole[] = [
  "background",
  "pattern",
  "accent",
];

/** パレットの選択、色の割り当て、1色からの生成 */
export const ColorPaletteSection: React.FC<Props> = ({ controller }) => {
  const { animalType, colors } = useAtomValue(sketchParametersAtom);
  const palettes = useAtomValue(palettesAtom);
  const [isOpen, setIsOpen] = useState(false);
  const [seedColor, setSeedColor] = useState("#E8671A");
  const [hueSpread, setHueSpread] = useState(30);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentColors = colors[animalType];
  const paletteIndex = palettes[currentColors.paletteIndex]
    ? currentColors.paletteIndex
    : 0;
  const currentPalette = palettes[paletteIndex];
  const animal =
    ANIMALS.find(({ type }) => type === animalType) ?? ANIMALS[0];

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  return (
    <Section
      icon={<PaletteIcon className="w-4 h-4 text-gray-700" />}
      title="配色"
      action={
        <span className="flex gap-1">
          <button
            type="button"
            onClick={controller.shufflePaletteColors}
            title="今のパレットの中で、色の割り当てを入れ替える"
            aria-label="色の割り当てを入れ替える"
            className={`${buttonSecondary} w-7 h-7`}
          >
            <ShuffleIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={controller.pickRandomPalette}
            title="パレットをランダムに選ぶ"
            aria-label="パレットをランダムに選ぶ"
            className={`${buttonSecondary} w-7 h-7`}
          >
            <DicesIcon className="w-3.5 h-3.5" />
          </button>
        </span>
      }
    >
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen((wasOpen) => !wasOpen)}
          title="パレットを選ぶ"
          aria-expanded={isOpen}
          className="w-full border border-gray-300/80 hover:border-gray-500 rounded bg-white/70 cursor-pointer overflow-hidden transition"
        >
          <span
            className="block h-3"
            style={{ background: getPaletteBandGradient(currentPalette) }}
          />
          <span className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] font-bold text-gray-900">
            <span className="truncate">{currentPalette.title}</span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        {isOpen && (
          <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white/95 backdrop-blur-xl border border-gray-300 rounded shadow-2xl max-h-72 overflow-y-auto custom-scrollbar">
            {palettes.map((palette, index) => (
              <button
                type="button"
                key={palette.title}
                title={palette.comment}
                onClick={() => {
                  controller.applyPalette(index);
                  setIsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-left text-[11px] text-gray-900 cursor-pointer hover:bg-gray-200/70"
              >
                <span
                  className="w-20 h-4 flex-shrink-0 border border-black/10"
                  style={{ background: getPaletteBandGradient(palette) }}
                />
                <span className="flex-1 truncate font-medium">
                  {palette.title}
                </span>
                {index === paletteIndex && (
                  <CheckIcon className="w-3.5 h-3.5 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-[11px] text-gray-700">
        {COLOR_ROLES.map((role) => (
          <label
            key={role}
            title={`${animal.colorLabels[role]}の色を変える`}
            className="flex items-center gap-1.5 p-1.5 rounded bg-white/50 border border-gray-200/70 cursor-pointer"
          >
            <input
              type="color"
              value={currentColors[role]}
              onChange={(event) =>
                controller.setColor(role, event.target.value.toUpperCase())
              }
              className="w-6 h-6 cursor-pointer bg-transparent flex-shrink-0"
            />
            <span className="truncate">{animal.colorLabels[role]}</span>
          </label>
        ))}
      </div>

      <div className="space-y-1">
        <span className="text-[11px] text-gray-600 font-medium">
          {animal.colorLabels.background}に使う色
        </span>
        <div className="flex flex-wrap gap-1.5">
          {currentPalette.colors.map(({ name, hex }) => {
            const isSelected =
              hex.toUpperCase() === currentColors.background.toUpperCase();
            return (
              <button
                type="button"
                key={`${name}-${hex}`}
                title={`${name} ${hex}`}
                aria-pressed={isSelected}
                onClick={() => controller.applyPalette(paletteIndex, hex)}
                style={{ backgroundColor: hex }}
                className={`w-7 h-7 cursor-pointer border border-white transition ${
                  isSelected
                    ? "ring-2 ring-gray-900"
                    : "ring-1 ring-black/20 hover:ring-black/60"
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-300/60 flex items-end gap-2">
        <input
          type="color"
          value={seedColor}
          onChange={(event) => setSeedColor(event.target.value)}
          title="パレットの元にする色"
          aria-label="パレットの元にする色"
          className="w-8 h-8 cursor-pointer bg-transparent flex-shrink-0"
        />
        <div className="flex-1">
          <RangeSlider
            label="色相の広がり"
            tooltip="元の色から、色相をどこまで変えるか"
            value={hueSpread}
            display={`${hueSpread}°`}
            min={0}
            max={120}
            step={1}
            onChange={setHueSpread}
          />
        </div>
        <button
          type="button"
          onClick={() =>
            controller.generateGradientTheme(seedColor, hueSpread)
          }
          title="選んだ1色から、まとまりのある5色のパレットを作る"
          className={`${buttonSecondary} px-2 h-8 flex-shrink-0`}
        >
          <WandSparklesIcon className="w-3.5 h-3.5" /> 生成
        </button>
      </div>
    </Section>
  );
};
