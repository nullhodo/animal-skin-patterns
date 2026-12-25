import type p5 from "p5";
import { ANIMALS } from "../constants/parameters";
import { SLIDERS } from "../constants/sliders";
import type { SketchParameters } from "../types/sketch";
import { REACTION_RECIPES, getGrowthSignature } from "./reactionGrowth";
import commonSource from "./shaders/common.glsl?raw";
import fieldSource from "./shaders/reactionField.glsl?raw";
import initSource from "./shaders/reactionInit.glsl?raw";
import stepSource from "./shaders/reactionStep.glsl?raw";
import { toUniformName } from "./uniformName";

/** 計算する格子の一辺のマス数。画面や書き出しの解像度によらない */
export const REACTION_GRID_SIZE = 512;

/** まとめて進めるとき、GPUに命令を送り出す間隔 (ステップ) */
const FLUSH_INTERVAL_STEPS = 200;

// 画面全体を覆う三角形
const VERTEX_SOURCE = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

/** GLSLをコンパイルして、プログラムを作る */
function createProgram(
  gl: WebGL2RenderingContext,
  fragmentSource: string,
): WebGLProgram {
  const program = gl.createProgram() as WebGLProgram;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SOURCE],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error");
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "Program error");
  }
  return program;
}

/** p5 1系の型定義にない、フレームバッファの必要な部分 */
export interface StateBuffer {
  framebuffer: WebGLFramebuffer;
  color: { rawTexture: () => WebGLTexture };
}

/**
 * 反応拡散をGPUで計算する。
 * 状態は、パラメータ・乱数シード・ステップ数だけで決まる
 */
export class ReactionSimulation {
  private readonly gl: WebGL2RenderingContext;
  private readonly buffers: [StateBuffer, StateBuffer];
  private readonly guideTexture: WebGLTexture;
  private readonly initFramebuffer: WebGLFramebuffer;
  private readonly initProgram: WebGLProgram;
  private readonly stepProgram: WebGLProgram;
  private readonly vertexArray: WebGLVertexArrayObject;
  private readonly locations = new Map<
    WebGLProgram,
    Map<string, WebGLUniformLocation | null>
  >();
  private signature = "";
  private stepCount = 0;
  private current = 0;

  constructor(p: p5) {
    const gl = (p as unknown as { drawingContext: WebGL2RenderingContext })
      .drawingContext;
    this.gl = gl;
    if (!gl.getExtension("EXT_color_buffer_float")) {
      throw new Error("Float textures are not supported");
    }
    this.initProgram = createProgram(
      gl,
      [commonSource, fieldSource, initSource].join("\n"),
    );
    this.stepProgram = createProgram(
      gl,
      [commonSource, fieldSource, stepSource].join("\n"),
    );
    this.buffers = [this.createStateBuffer(p), this.createStateBuffer(p)];
    this.vertexArray = gl.createVertexArray() as WebGLVertexArrayObject;
    this.initFramebuffer = gl.createFramebuffer() as WebGLFramebuffer;

    const boundTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    this.guideTexture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, this.guideTexture);
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      gl.RGBA32F,
      REACTION_GRID_SIZE,
      REACTION_GRID_SIZE,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, boundTexture);
  }

  /** 最新の状態。p5のシェーダーにそのまま渡せる */
  get state(): StateBuffer {
    return this.buffers[this.current];
  }

  /** p5のシェーダーから読める、浮動小数点のフレームバッファを作る */
  private createStateBuffer(p: p5): StateBuffer {
    return (
      p as unknown as {
        createFramebuffer: (options: object) => StateBuffer;
      }
    ).createFramebuffer({
      width: REACTION_GRID_SIZE,
      height: REACTION_GRID_SIZE,
      density: 1,
      format: "float",
      textureFiltering: "nearest",
      depth: false,
      antialias: false,
    });
  }

  /** uniformの場所を返す。2回目からは覚えたものを使う */
  private locate(program: WebGLProgram, name: string) {
    let names = this.locations.get(program);
    if (!names) {
      names = new Map();
      this.locations.set(program, names);
    }
    let location = names.get(name);
    if (location === undefined) {
      location = this.gl.getUniformLocation(program, name);
      names.set(name, location);
    }
    return location;
  }

  /** 指定したステップの状態にする。戻るときは最初から計算し直す */
  advanceTo(parameters: SketchParameters, targetSteps: number): void {
    const signature = getGrowthSignature(parameters);
    const target = Math.floor(targetSteps);
    const needsInit =
      signature !== this.signature || target < this.stepCount;
    if (!needsInit && target === this.stepCount) return;

    const { gl } = this;
    // p5が覚えているWebGLの状態を、最後に元へ戻す
    const saved = {
      program: gl.getParameter(gl.CURRENT_PROGRAM),
      framebuffer: gl.getParameter(gl.FRAMEBUFFER_BINDING),
      vertexArray: gl.getParameter(gl.VERTEX_ARRAY_BINDING),
      viewport: gl.getParameter(gl.VIEWPORT) as Int32Array,
      activeTexture: gl.getParameter(gl.ACTIVE_TEXTURE),
      isBlending: gl.isEnabled(gl.BLEND),
      isDepthTesting: gl.isEnabled(gl.DEPTH_TEST),
    };
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vertexArray);
    gl.viewport(0, 0, REACTION_GRID_SIZE, REACTION_GRID_SIZE);

    if (needsInit) {
      this.initialize(parameters);
      this.signature = signature;
      this.stepCount = 0;
    }
    this.runSteps(parameters, target);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(saved.activeTexture);
    gl.useProgram(saved.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, saved.framebuffer);
    gl.bindVertexArray(saved.vertexArray);
    const [x, y, width, height] = saved.viewport;
    gl.viewport(x, y, width, height);
    if (saved.isBlending) gl.enable(gl.BLEND);
    if (saved.isDepthTesting) gl.enable(gl.DEPTH_TEST);
  }

  /** 2つのプログラムに共通の値を渡す */
  private setSharedUniforms(
    program: WebGLProgram,
    parameters: SketchParameters,
  ): void {
    const { gl } = this;
    gl.useProgram(program);
    gl.uniform1i(
      this.locate(program, "uSeed"),
      parameters.randomSeedValue,
    );
    gl.uniform1i(
      this.locate(program, "uAnimal"),
      ANIMALS.findIndex(({ type }) => type === parameters.animalType),
    );
    gl.uniform1f(this.locate(program, "uGridSize"), REACTION_GRID_SIZE);
    gl.uniform1f(
      this.locate(program, "uCellsPerUnit"),
      REACTION_RECIPES[parameters.animalType].cellsPerUnit,
    );
    for (const { key } of SLIDERS) {
      gl.uniform1f(
        this.locate(program, toUniformName(key)),
        parameters[key],
      );
    }
  }

  /** 種をまいた状態と、場所ごとの条件を書き込む */
  private initialize(parameters: SketchParameters): void {
    const { gl } = this;
    this.setSharedUniforms(this.initProgram, parameters);
    this.current = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.initFramebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.state.color.rawTexture(),
      0,
    );
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT1,
      gl.TEXTURE_2D,
      this.guideTexture,
      0,
    );
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** 目標のステップまで、2枚のバッファを交互に書き換えて進める */
  private runSteps(parameters: SketchParameters, target: number): void {
    const { gl, stepProgram } = this;
    const { feed, kill, ringStartStep } =
      REACTION_RECIPES[parameters.animalType];
    this.setSharedUniforms(stepProgram, parameters);
    gl.uniform2f(this.locate(stepProgram, "uFeedKill"), feed, kill);
    gl.uniform1i(this.locate(stepProgram, "uState"), 0);
    gl.uniform1i(this.locate(stepProgram, "uGuide"), 1);
    const ringStageLocation = this.locate(stepProgram, "uIsRingStage");
    const ringStartLocation = this.locate(stepProgram, "uIsRingStart");
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.guideTexture);
    gl.activeTexture(gl.TEXTURE0);

    while (this.stepCount < target) {
      const step = this.stepCount;
      const isRingStage =
        ringStartStep !== undefined && step >= ringStartStep;
      gl.uniform1i(ringStageLocation, isRingStage ? 1 : 0);
      gl.uniform1i(ringStartLocation, step === ringStartStep ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, this.state.color.rawTexture());
      this.current = 1 - this.current;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.state.framebuffer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.stepCount++;
      if (this.stepCount % FLUSH_INTERVAL_STEPS === 0) gl.flush();
    }
  }
}
