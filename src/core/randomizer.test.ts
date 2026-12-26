import { describe, expect, it } from "vitest";
import { PALETTES } from "../constants/palettes";
import {
  ANIMALS,
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
} from "../constants/parameters";
import { SLIDERS, getActiveSliders } from "../constants/sliders";
import type { SketchParameters } from "../types/sketch";
import { createSeededRandom } from "../utils/random";
import { randomizeParameters } from "./randomizer";

describe("randomizeParameters", () => {
  it("値は範囲に収まり、対象外と他の動物の項目は変わらない", () => {
    const random = createSeededRandom(7);
    for (const { type } of ANIMALS) {
      const base = { ...DEFAULT_PARAMETERS, animalType: type };
      const active = new Set(getActiveSliders(base).map(({ key }) => key));
      for (let trial = 0; trial < 50; trial++) {
        const next = randomizeParameters(
          base,
          DEFAULT_RANDOM_TARGETS,
          PALETTES,
          random,
        );
        expect(next.animalType).toBe(type);
        for (const { key, min, max } of SLIDERS) {
          expect(next[key]).toBeGreaterThanOrEqual(min);
          expect(next[key]).toBeLessThanOrEqual(max);
          if (!active.has(key) || !DEFAULT_RANDOM_TARGETS[key]) {
            expect(next[key]).toBe(base[key]);
          }
        }
      }
    }
  });

  it("もう一方の作り方だけで使う項目は変わらない", () => {
    const base: SketchParameters = {
      ...DEFAULT_PARAMETERS,
      animalType: "leopard",
    };
    const targets = { ...DEFAULT_RANDOM_TARGETS, motionSpeed: true };
    const next = randomizeParameters(base, targets, PALETTES);
    expect(next.motionSpeed).toBe(base.motionSpeed);
    expect(next.patternMethods).toEqual(base.patternMethods);
  });

  it("同じ乱数シードなら、同じ結果になる", () => {
    const run = () =>
      randomizeParameters(
        DEFAULT_PARAMETERS,
        DEFAULT_RANDOM_TARGETS,
        PALETTES,
        createSeededRandom(42),
      );
    expect(run()).toEqual(run());
  });

  it("動物を対象にすると、必ず別の動物になる", () => {
    const next = randomizeParameters(
      DEFAULT_PARAMETERS,
      { ...DEFAULT_RANDOM_TARGETS, animalType: true },
      PALETTES,
    );
    expect(next.animalType).not.toBe(DEFAULT_PARAMETERS.animalType);
  });
});
