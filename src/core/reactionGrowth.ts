import type {
  AnimalType,
  NumericParamKey,
  SketchParameters,
} from "../types/sketch";

interface ReactionRecipe {
  /** 材料の補給と、色素の分解の速さ */
  feed: number;
  kill: number;
  /** 画面の短辺にあたる長さを、何マスで計算するか */
  cellsPerUnit: number;
  /** 模様が落ち着くまでのステップ数。ここで計算を止める */
  matureSteps: number;
  /** 2段目の反応を始めるステップ */
  ringStartStep?: number;
  /** 変えると最初から育て直す項目 */
  growthKeys: readonly NumericParamKey[];
}

/** 動物ごとの反応拡散の条件 */
export const REACTION_RECIPES: Record<AnimalType, ReactionRecipe> = {
  zebra: {
    feed: 0.037,
    kill: 0.06,
    cellsPerUnit: 112,
    matureSteps: 6000,
    growthKeys: ["stripeCurve", "stripeBranch"],
  },
  crocodile: {
    feed: 0.03,
    kill: 0.062,
    cellsPerUnit: 136,
    matureSteps: 6000,
    growthKeys: ["bellyColumns", "scaleFineness", "scaleIrregularity"],
  },
  leopard: {
    feed: 0.039,
    kill: 0.058,
    cellsPerUnit: 112,
    matureSteps: 7000,
    ringStartStep: 3500,
    growthKeys: ["rosetteSize", "rosetteGap", "rosetteDistortion"],
  },
  gecko: {
    feed: 0.035,
    kill: 0.0615,
    cellsPerUnit: 160,
    matureSteps: 6000,
    growthKeys: ["spotDensity", "bandStrength"],
  },
};

/** 「育つ速さ」が1のとき、1秒に進めるステップ数 */
const STEPS_PER_SECOND = 2400;

/** 育ち方を決める値をまとめる。これが同じなら同じ模様に育つ */
export function getGrowthSignature(parameters: SketchParameters): string {
  const { animalType, randomSeedValue } = parameters;
  const values = REACTION_RECIPES[animalType].growthKeys.map(
    (key) => parameters[key],
  );
  return [animalType, randomSeedValue, ...values].join("/");
}

/** 反応拡散を何ステップ目まで進めるかを数える */
export class GrowthClock {
  private signature = "";
  private stepCount = 0;

  get steps(): number {
    return this.stepCount;
  }

  /** 時間の分だけ進める。育ち方が変わったときは0から数え直す */
  advance(parameters: SketchParameters, elapsedMs: number): void {
    const signature = getGrowthSignature(parameters);
    if (signature !== this.signature) {
      this.signature = signature;
      this.stepCount = 0;
    }
    this.stepCount = Math.min(
      REACTION_RECIPES[parameters.animalType].matureSteps,
      this.stepCount +
        (elapsedMs / 1000) * parameters.growthSpeed * STEPS_PER_SECOND,
    );
  }

  /** 保存した状態の続きから数える */
  restore(parameters: SketchParameters, steps: number): void {
    this.signature = getGrowthSignature(parameters);
    this.stepCount = steps;
  }

  /** 0から数え直す */
  restart(): void {
    this.stepCount = 0;
  }
}
