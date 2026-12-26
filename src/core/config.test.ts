import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
} from "../constants/parameters";
import {
  buildConfigFile,
  buildFilenameBase,
  parseConfigFile,
  resolveExportSize,
} from "./config";

describe("resolveExportSize", () => {
  it.each([
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
    { width: 1000, height: 1000 },
    { width: 3840, height: 2160 },
  ])("$width x $height の縦横比を保ち、短辺が1980px以上になる", (size) => {
    const result = resolveExportSize(size);
    expect(Math.min(result.width, result.height)).toBeGreaterThanOrEqual(
      1980,
    );
    expect(result.width / result.height).toBeCloseTo(
      size.width / size.height,
      2,
    );
  });
});

describe("buildFilenameBase", () => {
  it("スケッチ名・日時・解像度をつなぐ", () => {
    const date = new Date(2025, 11, 30, 10, 24, 9);
    expect(buildFilenameBase({ width: 2880, height: 3840 }, date)).toBe(
      "animal-skin-patterns_2025_1230_102409_2880x3840",
    );
  });
});

describe("parseConfigFile", () => {
  it("保存して読み込むと、同じ状態に戻る", () => {
    const parameters = structuredClone(DEFAULT_PARAMETERS);
    parameters.animalType = "gecko";
    parameters.patternMethods.gecko = "direct";
    parameters.spotSize = 0.72;
    parameters.randomSeedValue = 98765;
    parameters.colors.gecko.pattern = "#123456";
    const randomTargets = { ...DEFAULT_RANDOM_TARGETS, spotSize: false };
    const config = buildConfigFile({
      resolution: { width: 2160, height: 2160 },
      canvasSize: { width: 800, height: 800 },
      paletteTitle: "レオパ",
      timeSeconds: 12.34,
      growthSteps: 2500,
      parameters,
      randomTargets,
    });
    expect(parseConfigFile(JSON.stringify(config))).toEqual({
      ok: true,
      parameters,
      timeSeconds: 12.34,
      growthSteps: 2500,
      randomTargets,
    });
  });

  it("足りない項目や不正な値は初期値で補う", () => {
    const result = parseConfigFile(
      JSON.stringify({
        growthSteps: -5,
        parameters: {
          animalType: "cat",
          patternMethods: { zebra: "magic" },
          patternScale: 999,
          stripeWidth: "wide",
          colors: { zebra: { pattern: "red" } },
        },
      }),
    );
    expect(result).toEqual({
      ok: true,
      parameters: { ...DEFAULT_PARAMETERS, patternScale: 2.5 },
      timeSeconds: 0,
      growthSteps: 0,
      randomTargets: DEFAULT_RANDOM_TARGETS,
    });
  });

  it("動物ごとの作り方がない古いファイルは、当時の作り方で読む", () => {
    const readMethods = (parameters: object) => {
      const result = parseConfigFile(JSON.stringify({ parameters }));
      return (
        result.ok &&
        new Set(Object.values(result.parameters.patternMethods))
      );
    };
    expect(readMethods({})).toEqual(new Set(["direct"]));
    expect(readMethods({ patternMethod: "reaction" })).toEqual(
      new Set(["reaction"]),
    );
  });

  it("関係のないファイルはエラーにする", () => {
    expect(parseConfigFile("not json").ok).toBe(false);
    expect(parseConfigFile("[]").ok).toBe(false);
  });
});
