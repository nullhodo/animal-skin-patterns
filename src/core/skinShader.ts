import type p5 from "p5";
import { ANIMALS } from "../constants/parameters";
import { SLIDERS } from "../constants/sliders";
import type { NumericParamKey, SketchParameters } from "../types/sketch";
import { hexToRgb } from "../utils/color";
import commonSource from "./shaders/common.glsl?raw";
import crocodileSource from "./shaders/crocodile.glsl?raw";
import geckoSource from "./shaders/gecko.glsl?raw";
import leopardSource from "./shaders/leopard.glsl?raw";
import mainSource from "./shaders/main.glsl?raw";
import zebraSource from "./shaders/zebra.glsl?raw";

const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
void main() {
  gl_Position = vec4(aPosition.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SOURCE = [
  commonSource,
  zebraSource,
  crocodileSource,
  leopardSource,
  geckoSource,
  mainSource,
].join("\n");

/** スライダーのキーを、シェーダー側のuniform名に変える */
const toUniformName = (key: NumericParamKey) =>
  `u${key[0].toUpperCase()}${key.slice(1)}`;

const SLIDER_UNIFORMS = SLIDERS.map(({ key }) => ({
  key,
  name: toUniformName(key),
}));

/** 16進数の色を、シェーダーに渡す0〜1の配列に変える */
const toShaderColor = (hex: string) =>
  hexToRgb(hex).map((channel) => channel / 255);

interface SkinFrame {
  parameters: SketchParameters;
  timeSeconds: number;
  /** 描画する実際の画素数 */
  pixelWidth: number;
  pixelHeight: number;
  isDebug: boolean;
}

/** 4種類の模様を描くシェーダーを作る */
export function createSkinShader(p: p5): p5.Shader {
  return p.createShader(VERTEX_SOURCE, FRAGMENT_SOURCE);
}

/** 画面全体に模様を描く。結果は引数だけで決まる */
export function renderSkin(
  p: p5,
  skinShader: p5.Shader,
  frame: SkinFrame,
): void {
  const { parameters } = frame;
  const colors = parameters.colors[parameters.animalType];

  p.shader(skinShader);
  p.noStroke();
  skinShader.setUniform("uResolution", [
    frame.pixelWidth,
    frame.pixelHeight,
  ]);
  skinShader.setUniform("uTime", frame.timeSeconds);
  skinShader.setUniform("uSeed", parameters.randomSeedValue);
  skinShader.setUniform(
    "uAnimal",
    ANIMALS.findIndex(({ type }) => type === parameters.animalType),
  );
  skinShader.setUniform("uDebug", frame.isDebug ? 1 : 0);
  skinShader.setUniform(
    "uBackgroundColor",
    toShaderColor(colors.background),
  );
  skinShader.setUniform("uPatternColor", toShaderColor(colors.pattern));
  skinShader.setUniform("uAccentColor", toShaderColor(colors.accent));
  for (const { key, name } of SLIDER_UNIFORMS) {
    skinShader.setUniform(name, parameters[key]);
  }
  p.quad(-1, -1, 1, -1, 1, 1, -1, 1);
}
