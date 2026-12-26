export type Rgb = [number, number, number];

interface PaletteColor {
  name: string;
  hex: string;
  rgb: Rgb;
}

export interface ColorPalette {
  title: string;
  comment: string;
  colors: PaletteColor[];
  isCustomGradient?: boolean;
}

export type AnimalType = "zebra" | "crocodile" | "leopard" | "gecko";

/** 模様の作り方。direct は座標からの直接計算、reaction は反応拡散 */
export type PatternMethod = "direct" | "reaction";

export type ColorRole = "background" | "pattern" | "accent";

/** 動物1種類分の配色 */
export interface AnimalColors {
  paletteIndex: number;
  background: string;
  pattern: string;
  accent: string;
}

/** スライダーで動かす数値のパラメータ */
export interface NumericParameters {
  // 全体
  patternScale: number;
  patternAngle: number;
  toneVariation: number;
  motionSpeed: number;
  growthSpeed: number;
  // シマウマ
  stripeWidth: number;
  stripeCurve: number;
  stripeBranch: number;
  shadowStripe: number;
  // わに革
  bellyColumns: number;
  scaleFineness: number;
  scaleIrregularity: number;
  grooveWidth: number;
  wrinkleStrength: number;
  // ヒョウ
  rosetteSize: number;
  rosetteThickness: number;
  rosetteGap: number;
  rosetteDistortion: number;
  // レオパ
  spotSize: number;
  spotDensity: number;
  bandStrength: number;
  tubercleSize: number;
  granuleSize: number;
  // 質感
  furLength: number;
  furContrast: number;
  reliefStrength: number;
  glossiness: number;
  lightAngle: number;
  grainIntensity: number;
}

export type NumericParamKey = keyof NumericParameters;

/** JSONに保存し、元に戻す・やり直すの対象になる全パラメータ */
export interface SketchParameters extends NumericParameters {
  animalType: AnimalType;
  patternMethods: Record<AnimalType, PatternMethod>;
  colors: Record<AnimalType, AnimalColors>;
  randomSeedValue: number;
}

export type RandomTargetKey =
  | NumericParamKey
  | "animalType"
  | "paletteColors";

export type RandomTargets = Record<RandomTargetKey, boolean>;

export interface SketchConfigFile {
  sketchTitle: string;
  exportedAt: string;
  resolution: { width: number; height: number };
  canvasSize: { width: number; height: number };
  paletteTitle: string;
  /** 模様のゆらぎの位相 (秒) */
  timeSeconds: number;
  /** 反応拡散を進めたステップ数 */
  growthSteps: number;
  parameters: SketchParameters;
  randomTargets: RandomTargets;
}
