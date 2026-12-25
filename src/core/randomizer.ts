import { ANIMALS } from "../constants/parameters";
import { getActiveSliders } from "../constants/sliders";
import type {
  ColorPalette,
  RandomTargets,
  SketchParameters,
} from "../types/sketch";
import type { RandomSource } from "../utils/random";
import { assignPaletteColors } from "./palette";

/** stepの小数点以下の桁数を返す */
const countDecimals = (step: number) =>
  (String(step).split(".")[1] ?? "").length;

/** 選んだ対象だけをランダムに変える。乱数シードは毎回変わる */
export function randomizeParameters(
  parameters: SketchParameters,
  targets: RandomTargets,
  palettes: readonly ColorPalette[],
  random: RandomSource = Math.random,
): SketchParameters {
  const next: SketchParameters = {
    ...parameters,
    randomSeedValue: Math.floor(random() * 1_000_000),
  };

  if (targets.animalType) {
    // 必ず今と違う動物にする
    const others = ANIMALS.filter(
      ({ type }) => type !== parameters.animalType,
    );
    next.animalType = others[Math.floor(random() * others.length)].type;
  }

  for (const slider of getActiveSliders(next.animalType)) {
    if (!targets[slider.key]) continue;
    const [min, max] = slider.randomRange ?? [slider.min, slider.max];
    const stepCount = Math.round((max - min) / slider.step);
    const value =
      min + Math.floor(random() * (stepCount + 1)) * slider.step;
    next[slider.key] = Number(value.toFixed(countDecimals(slider.step)));
  }

  if (targets.paletteColors) {
    const paletteIndex = Math.floor(random() * palettes.length);
    next.colors = {
      ...parameters.colors,
      [next.animalType]: assignPaletteColors(
        palettes[paletteIndex],
        paletteIndex,
        next.animalType,
        { random },
      ),
    };
  }
  return next;
}
