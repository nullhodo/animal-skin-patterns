import type {
  AnimalType,
  ColorRole,
  NumericParamKey,
  NumericParameters,
  PatternMethod,
  RandomTargets,
  SketchParameters,
} from "../types/sketch";
import { PALETTES } from "./palettes";
import { SLIDERS } from "./sliders";

/** 書き出しファイル名とJSONに使うスケッチ名 */
export const SKETCH_TITLE = "animal-skin-patterns";

/** この時間 (ms) 操作がないとパネルを閉じる */
export const UI_IDLE_TIMEOUT_MS = 12000;

export const MAX_HISTORY_DEPTH = 40;

export const FRAME_RATE = 60;

/** 書き出す画像の短辺の最小値 (px) */
export const MIN_EXPORT_DIMENSION = 2160;

interface AnimalDefinition {
  type: AnimalType;
  label: string;
  colorLabels: Record<ColorRole, string>;
}

/** 動物の一覧。並び順はシェーダーの uAnimal の番号と同じ */
export const ANIMALS: readonly AnimalDefinition[] = [
  {
    type: "zebra",
    label: "シマウマ",
    colorLabels: { background: "地色", pattern: "縞", accent: "影縞" },
  },
  {
    type: "crocodile",
    label: "わに革",
    colorLabels: {
      background: "溝",
      pattern: "腹の鱗",
      accent: "脇の鱗",
    },
  },
  {
    type: "leopard",
    label: "ヒョウ",
    colorLabels: {
      background: "地色",
      pattern: "斑紋",
      accent: "輪の中",
    },
  },
  {
    type: "gecko",
    label: "レオパ",
    colorLabels: { background: "地色", pattern: "斑点", accent: "帯" },
  },
];

/** 作り方の一覧 */
export const PATTERN_METHODS: readonly {
  type: PatternMethod;
  label: string;
  tooltip: string;
}[] = [
  {
    type: "direct",
    label: "数式",
    tooltip: "座標から直接計算する",
  },
  {
    type: "reaction",
    label: "反応拡散",
    tooltip: "2種類の物質の反応と広がりから模様を育てる",
  },
];

/** 指定した番号のパレットを、並び順のまま地色・模様・差し色に割り当てる */
const naturalColors = (paletteIndex: number) => {
  const [background, pattern, accent] = PALETTES[paletteIndex].colors;
  return {
    paletteIndex,
    background: background.hex,
    pattern: pattern.hex,
    accent: accent.hex,
  };
};

export const DEFAULT_PARAMETERS: SketchParameters = {
  ...(Object.fromEntries(
    SLIDERS.map(({ key, initial }) => [key, initial]),
  ) as Record<NumericParamKey, number> as NumericParameters),
  animalType: "zebra",
  patternMethods: {
    zebra: "reaction",
    crocodile: "direct",
    leopard: "reaction",
    gecko: "reaction",
  },
  colors: {
    zebra: naturalColors(0),
    crocodile: naturalColors(1),
    leopard: naturalColors(2),
    gecko: naturalColors(3),
  },
  randomSeedValue: 1225,
};

export const DEFAULT_RANDOM_TARGETS: RandomTargets = {
  ...(Object.fromEntries(
    SLIDERS.map(({ key, isRandomTarget }) => [
      key,
      isRandomTarget ?? true,
    ]),
  ) as Record<NumericParamKey, boolean>),
  animalType: false,
  paletteColors: true,
};
