import type p5 from "p5";
import { SLIDERS } from "../constants/sliders";
import type {
  AnimalType,
  PatternMethod,
  SketchParameters,
} from "../types/sketch";
import { hexToRgb } from "../utils/color";
import { REACTION_RECIPES } from "./reactionGrowth";
import {
  REACTION_GRID_SIZE,
  type StateBuffer,
} from "./reactionSimulation";
import commonSource from "./shaders/common.glsl?raw";
import crocodileSource from "./shaders/crocodile.glsl?raw";
import geckoSource from "./shaders/gecko.glsl?raw";
import leopardSource from "./shaders/leopard.glsl?raw";
import mainSource from "./shaders/main.glsl?raw";
import reactionFieldSource from "./shaders/reactionField.glsl?raw";
import reactionViewSource from "./shaders/reactionView.glsl?raw";
import zebraSource from "./shaders/zebra.glsl?raw";
import { toUniformName } from "./uniformName";

const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
void main() {
  gl_Position = vec4(aPosition.xy, 0.0, 1.0);
}
`;

const ANIMAL_SOURCES: Record<
  AnimalType,
  { source: string; functionName: string }
> = {
  zebra: { source: zebraSource, functionName: "shadeZebra" },
  crocodile: { source: crocodileSource, functionName: "shadeCrocodile" },
  leopard: { source: leopardSource, functionName: "shadeLeopard" },
  gecko: { source: geckoSource, functionName: "shadeGecko" },
};

/**
 * 動物と作り方に合わせて、必要な部分だけのシェーダーを組み立てる。
 * 1つにまとめると、Windowsではコンパイルに10秒以上かかる
 */
function buildFragmentSource(
  animalType: AnimalType,
  patternMethod: PatternMethod,
): string {
  const { source, functionName } = ANIMAL_SOURCES[animalType];
  const reactionSources =
    patternMethod === "reaction"
      ? ["#define IS_REACTION", reactionFieldSource, reactionViewSource]
      : [];
  return [
    commonSource,
    ...reactionSources,
    source,
    `#define SHADE_ANIMAL ${functionName}`,
    mainSource,
  ].join("\n");
}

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
  /** 反応拡散の状態。直接計算するときは null */
  reactionState: StateBuffer | null;
}

/** 指定した動物と作り方の模様を描くシェーダーを作る */
export function createSkinShader(
  p: p5,
  { animalType, patternMethods }: SketchParameters,
): p5.Shader {
  return p.createShader(
    VERTEX_SOURCE,
    buildFragmentSource(animalType, patternMethods[animalType]),
  );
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
  if (frame.reactionState) {
    skinShader.setUniform("uGridSize", REACTION_GRID_SIZE);
    skinShader.setUniform(
      "uCellsPerUnit",
      REACTION_RECIPES[parameters.animalType].cellsPerUnit,
    );
    skinShader.setUniform(
      "uReactionState",
      frame.reactionState as unknown as p5.Graphics,
    );
  }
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
