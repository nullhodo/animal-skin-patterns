import type { NumericParamKey } from "../types/sketch";

/** スライダーのキーを、シェーダー側のuniform名に変える */
export const toUniformName = (key: NumericParamKey) =>
  `u${key[0].toUpperCase()}${key.slice(1)}`;
