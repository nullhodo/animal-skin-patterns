import {
  ANIMALS,
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
  MIN_EXPORT_DIMENSION,
  PATTERN_METHODS,
  SKETCH_TITLE,
} from "../constants/parameters";
import { SLIDERS } from "../constants/sliders";
import type {
  AnimalColors,
  PatternMethod,
  RandomTargetKey,
  RandomTargets,
  SketchConfigFile,
  SketchParameters,
} from "../types/sketch";
import { getFormattedDate } from "../utils/date";
import { clamp } from "../utils/math";
import { REACTION_RECIPES } from "./reactionGrowth";

interface Size {
  width: number;
  height: number;
}

/** 画面の縦横比を保ったまま、短辺が基準以上になる書き出しサイズを返す */
export function resolveExportSize(canvasSize: Size): Size {
  const shortSide = Math.max(
    1,
    Math.min(canvasSize.width, canvasSize.height),
  );
  const scale = Math.max(1, MIN_EXPORT_DIMENSION / shortSide);
  return {
    width: Math.round(canvasSize.width * scale),
    height: Math.round(canvasSize.height * scale),
  };
}

/** 拡張子を除いた書き出しファイル名を作る */
export function buildFilenameBase(
  { width, height }: Size,
  date = new Date(),
): string {
  return `${SKETCH_TITLE}_${getFormattedDate(date)}_${width}x${height}`;
}

/** 保存用のJSONの中身を組み立てる */
export function buildConfigFile(
  contents: Omit<SketchConfigFile, "sketchTitle" | "exportedAt">,
): SketchConfigFile {
  return {
    sketchTitle: SKETCH_TITLE,
    exportedAt: getFormattedDate(),
    ...structuredClone(contents),
  };
}

type ParsedConfig =
  | {
      ok: true;
      parameters: SketchParameters;
      timeSeconds: number;
      growthSteps: number;
      randomTargets: RandomTargets;
    }
  | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

const isPatternMethod = (value: unknown): value is PatternMethod =>
  PATTERN_METHODS.some(({ type }) => type === value);

/** 1種類分の配色を読み、欠けている色や不正な色を初期値で補う */
function parseColors(
  source: unknown,
  fallback: AnimalColors,
): AnimalColors {
  if (!isRecord(source)) return { ...fallback };
  const pick = (role: "background" | "pattern" | "accent") => {
    const value = source[role];
    return isHexColor(value) ? value.toUpperCase() : fallback[role];
  };
  return {
    paletteIndex: Number.isInteger(source.paletteIndex)
      ? Math.max(0, source.paletteIndex as number)
      : fallback.paletteIndex,
    background: pick("background"),
    pattern: pick("pattern"),
    accent: pick("accent"),
  };
}

/** 保存したJSONを読む。足りない項目や不正な値は初期値で補う */
export function parseConfigFile(jsonText: string): ParsedConfig {
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "JSONファイルを読み取れませんでした" };
  }
  if (!isRecord(data) || !isRecord(data.parameters)) {
    return {
      ok: false,
      error: "このスケッチの設定ファイルではありません",
    };
  }

  const source = data.parameters;
  const parameters = structuredClone(DEFAULT_PARAMETERS);
  for (const { key, min, max } of SLIDERS) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      parameters[key] = clamp(value, min, max);
    }
  }
  if (Number.isInteger(source.randomSeedValue)) {
    parameters.randomSeedValue = source.randomSeedValue as number;
  }
  const colors = isRecord(source.colors) ? source.colors : {};
  for (const { type } of ANIMALS) {
    if (source.animalType === type) parameters.animalType = type;
    parameters.colors[type] = parseColors(
      colors[type],
      DEFAULT_PARAMETERS.colors[type],
    );
  }

  // 動物ごとの指定がない古いファイルは、当時の作り方をすべての動物に使う
  const methods = isRecord(source.patternMethods)
    ? source.patternMethods
    : null;
  const legacyMethod = isPatternMethod(source.patternMethod)
    ? source.patternMethod
    : "direct";
  for (const { type } of ANIMALS) {
    const method = methods ? methods[type] : legacyMethod;
    if (isPatternMethod(method)) parameters.patternMethods[type] = method;
  }

  const randomTargets = { ...DEFAULT_RANDOM_TARGETS };
  if (isRecord(data.randomTargets)) {
    for (const key of Object.keys(randomTargets) as RandomTargetKey[]) {
      const value = data.randomTargets[key];
      if (typeof value === "boolean") randomTargets[key] = value;
    }
  }

  const { timeSeconds, growthSteps } = data;
  const { matureSteps } = REACTION_RECIPES[parameters.animalType];
  return {
    ok: true,
    parameters,
    timeSeconds:
      typeof timeSeconds === "number" && Number.isFinite(timeSeconds)
        ? timeSeconds
        : 0,
    growthSteps:
      typeof growthSteps === "number" && Number.isFinite(growthSteps)
        ? clamp(growthSteps, 0, matureSteps)
        : 0,
    randomTargets,
  };
}
