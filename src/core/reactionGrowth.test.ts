import { describe, expect, it } from "vitest";
import { ANIMALS, DEFAULT_PARAMETERS } from "../constants/parameters";
import type { SketchParameters } from "../types/sketch";
import {
  GrowthClock,
  REACTION_RECIPES,
  getGrowthSignature,
} from "./reactionGrowth";

const PARAMETERS: SketchParameters = {
  ...DEFAULT_PARAMETERS,
  animalType: "leopard",
  patternMethod: "reaction",
};

describe("getGrowthSignature", () => {
  it("育ち方に関わる項目とシードだけで変わる", () => {
    const base = getGrowthSignature(PARAMETERS);
    const change = (patch: Partial<SketchParameters>) =>
      getGrowthSignature({ ...PARAMETERS, ...patch });
    expect(change({ rosetteGap: 0.1 })).not.toBe(base);
    expect(change({ randomSeedValue: 1 })).not.toBe(base);
    expect(change({ animalType: "zebra" })).not.toBe(base);
    expect(change({ patternScale: 2, furLength: 0 })).toBe(base);
    expect(change({ stripeCurve: 0 })).toBe(base);
  });
});

describe("GrowthClock", () => {
  it("時間と速さに比例して進み、育ちきったところで止まる", () => {
    for (const { type } of ANIMALS) {
      const parameters = { ...PARAMETERS, animalType: type };
      const clock = new GrowthClock();
      clock.advance(parameters, 100);
      const { steps } = clock;
      expect(steps).toBeGreaterThan(0);
      clock.advance({ ...parameters, growthSpeed: 2 }, 100);
      expect(clock.steps).toBeCloseTo(steps * 3);
      clock.advance(parameters, 1e6);
      expect(clock.steps).toBe(REACTION_RECIPES[type].matureSteps);
    }
  });

  it("育ち方が変わると、0から数え直す", () => {
    const clock = new GrowthClock();
    clock.advance(PARAMETERS, 1000);
    clock.advance({ ...PARAMETERS, randomSeedValue: 1 }, 0);
    expect(clock.steps).toBe(0);
  });

  it("保存した状態に合わせると、続きから数える", () => {
    const clock = new GrowthClock();
    clock.restore(PARAMETERS, 1234);
    clock.advance(PARAMETERS, 0);
    expect(clock.steps).toBe(1234);
    clock.restart();
    expect(clock.steps).toBe(0);
  });
});
