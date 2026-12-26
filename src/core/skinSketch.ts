import p5 from "p5";
import { FRAME_RATE } from "../constants/parameters";
import type { SketchParameters } from "../types/sketch";
import { downloadBlob } from "../utils/download";
import { GrowthClock } from "./reactionGrowth";
import {
  ReactionSimulation,
  type StateBuffer,
} from "./reactionSimulation";
import { VideoRecorder } from "./recorder";
import { createSkinShader, renderSkin } from "./skinShader";

interface SkinSketchCallbacks {
  getParameters: () => SketchParameters;
  isDebug: () => boolean;
  /** 描画の直前に、進んだ時間 (ms) を渡す */
  onBeforeRender: (elapsedMs: number) => void;
  /** 録画中、1フレームを取り込むたびに呼ぶ */
  onFrameCaptured: () => void;
  onFps: (fps: number) => void;
}

/** 処理落ちしたとき、一度に進める時間の上限 (ms) */
const MAX_FRAME_MS = 100;
const JPEG_QUALITY = 0.96;

/** p5のインスタンスを持ち、描画・時刻・画像の書き出しを受け持つ */
export class SkinSketch {
  readonly recorder: VideoRecorder;

  private readonly instance: p5;
  private canvasElement: HTMLCanvasElement | null = null;
  /** 動物と作り方の組み合わせごとのシェーダー。初めて使うときに作る */
  private readonly skinShaders = new Map<string, p5.Shader>();
  private simulation: ReactionSimulation | null = null;
  private readonly growth = new GrowthClock();
  private patternTime = 0;

  constructor(
    container: HTMLElement,
    private readonly callbacks: SkinSketchCallbacks,
  ) {
    this.recorder = new VideoRecorder(() => this.getCanvas());
    this.instance = new p5(this.defineSketch, container);
  }

  /** 模様のゆらぎの位相 (秒) */
  get timeSeconds(): number {
    return this.patternTime;
  }

  /** 反応拡散を進めたステップ数 */
  get growthSteps(): number {
    return this.growth.steps;
  }

  /** 保存したときの、ゆらぎの位相と育ち具合に合わせる */
  restoreProgress(progress: {
    parameters: SketchParameters;
    timeSeconds: number;
    growthSteps: number;
  }): void {
    this.patternTime = progress.timeSeconds;
    this.growth.restore(progress.parameters, progress.growthSteps);
  }

  /** 反応拡散の模様を最初から育て直す */
  restartGrowth(): void {
    this.growth.restart();
  }

  /** キャンバス要素を返す */
  private getCanvas(): HTMLCanvasElement {
    if (!this.canvasElement) throw new Error("Canvas is not ready yet");
    return this.canvasElement;
  }

  /** p5のsetupとdrawを定義する */
  private defineSketch = (p: p5) => {
    p.setup = () => {
      p.pixelDensity(Math.min(2, window.devicePixelRatio || 1));
      const renderer = p.createCanvas(
        p.windowWidth,
        p.windowHeight,
        p.WEBGL,
      );
      this.canvasElement = renderer.elt as HTMLCanvasElement;
      p.frameRate(FRAME_RATE);
      const { width, height } = this.canvasElement;
      console.log(`[SkinSketch] Canvas ready: ${width}x${height}px`);
    };

    p.draw = () => {
      // エンコードが追いつくまで待つ。時刻も進めないので動画はずれない
      if (this.recorder.isBusy) return;

      const elapsedMs = this.recorder.isRecording
        ? 1000 / FRAME_RATE
        : Math.min(p.deltaTime, MAX_FRAME_MS);
      this.callbacks.onBeforeRender(elapsedMs);
      const parameters = this.callbacks.getParameters();
      if (
        parameters.patternMethods[parameters.animalType] === "reaction"
      ) {
        this.growth.advance(parameters, elapsedMs);
      } else {
        this.patternTime += (elapsedMs / 1000) * parameters.motionSpeed;
      }
      this.render();

      if (this.recorder.isRecording) {
        this.recorder.captureFrame();
        this.callbacks.onFrameCaptured();
      }
      if (this.callbacks.isDebug() && p.frameCount % 12 === 0) {
        this.callbacks.onFps(Math.round(p.frameRate()));
      }
    };

    p.windowResized = () => {
      // 録画中は解像度を変えない
      if (this.recorder.isRecording) return;
      p.resizeCanvas(p.windowWidth, p.windowHeight);
    };
  };

  /** 今の時刻とパラメータで1枚描く */
  private render(isDebug = this.callbacks.isDebug()): void {
    const parameters = this.callbacks.getParameters();
    const { animalType, patternMethods } = parameters;
    const patternMethod = patternMethods[animalType];
    const shaderKey = `${animalType}/${patternMethod}`;
    let skinShader = this.skinShaders.get(shaderKey);
    if (!skinShader) {
      skinShader = createSkinShader(this.instance, parameters);
      this.skinShaders.set(shaderKey, skinShader);
    }
    let reactionState: StateBuffer | null = null;
    if (patternMethod === "reaction") {
      this.simulation ??= new ReactionSimulation(this.instance);
      this.simulation.advanceTo(parameters, this.growth.steps);
      reactionState = this.simulation.state;
    }
    const canvas = this.getCanvas();
    renderSkin(this.instance, skinShader, {
      parameters,
      timeSeconds: this.patternTime,
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      isDebug,
      reactionState,
    });
  }

  /** 画面上のキャンバスの大きさ (CSSピクセル) */
  getCanvasSize(): { width: number; height: number } {
    return { width: this.instance.width, height: this.instance.height };
  }

  /** 今の絵を指定した解像度で描き直し、JPGとして保存する */
  async exportJpg(
    width: number,
    height: number,
    filenameBase: string,
  ): Promise<void> {
    const p = this.instance;
    const saved = { ...this.getCanvasSize(), density: p.pixelDensity() };
    try {
      p.noLoop();
      p.pixelDensity(1);
      p.resizeCanvas(width, height, true);
      this.render(false);
      const blob = await new Promise<Blob | null>((resolve) =>
        this.getCanvas().toBlob(resolve, "image/jpeg", JPEG_QUALITY),
      );
      if (!blob) throw new Error("Failed to encode JPEG");
      downloadBlob(blob, `${filenameBase}.jpg`);
    } finally {
      p.pixelDensity(saved.density);
      p.resizeCanvas(saved.width, saved.height, true);
      this.render();
      p.loop();
    }
  }

  /** p5のインスタンスとキャンバスを片づける */
  remove(): void {
    this.instance.remove();
  }
}
