import { useStore } from "jotai";
import { type MutableRefObject, useCallback, useRef } from "react";
import { FRAME_RATE } from "../constants/parameters";
import { buildFilenameBase } from "../core/config";
import { getLoopFrameCount, getLoopIndex } from "../core/loopTiming";
import type { SkinSketch } from "../core/skinSketch";
import {
  IDLE_RECORDING_STATE,
  autoRandomPeriodMsAtom,
  isAutoRandomActiveAtom,
  recordingStateAtom,
  targetLoopCountAtom,
} from "../state/sketchStore";
import type { SketchConfigFile } from "../types/sketch";
import type { ConfigIO } from "./useConfigIO";
import { useToast } from "./useToast";

/** 経過秒数の表示を更新する間隔 (フレーム) */
const ELAPSED_UPDATE_FRAMES = 15;

interface LoopRecording {
  periodMs: number;
  frameCount: number;
  loopIndex: number;
}

export interface Recording {
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<void>;
  startLoopRecording: () => Promise<void>;
  toggleAutoRandom: (isActive: boolean) => void;
  /** 今の周期がどこまで進んだかを0〜1で返す */
  getAutoRandomProgress: () => number;
  handleBeforeRender: (elapsedMs: number) => void;
  handleFrameCaptured: () => void;
}

/** 録画と自動ランダムを受け持つ。録画中の時刻はフレーム数から求める */
export function useRecording(
  sketchRef: MutableRefObject<SkinSketch | null>,
  { captureConfig, saveConfig }: ConfigIO,
  advanceAutoRandom: () => void,
): Recording {
  const store = useStore();
  const toast = useToast();
  const cycleMsRef = useRef(0);
  const loopRef = useRef<LoopRecording | null>(null);
  const isStartingRef = useRef(false);
  // 録画を始めた時点の設定。読み込むと動画の冒頭から再現できる
  const startRef = useRef<{
    filenameBase: string;
    config: SketchConfigFile | null;
  } | null>(null);

  const startRecording = useCallback(async () => {
    const sketch = sketchRef.current;
    if (!sketch || sketch.recorder.isRecording || isStartingRef.current) {
      return false;
    }
    isStartingRef.current = true;
    const isStarted = await sketch.recorder.start();
    isStartingRef.current = false;
    if (!isStarted) {
      toast("録画を開始できませんでした");
      return false;
    }
    const size = sketch.recorder.getRecordingSize();
    startRef.current = {
      filenameBase: buildFilenameBase(size),
      config: captureConfig(size.width, size.height),
    };
    store.set(recordingStateAtom, {
      ...IDLE_RECORDING_STATE,
      isRecording: true,
    });
    return true;
  }, [captureConfig, sketchRef, store, toast]);

  const stopRecording = useCallback(async () => {
    const recorder = sketchRef.current?.recorder;
    const start = startRef.current;
    if (!recorder?.isRecording || !start) return;
    if (loopRef.current) store.set(isAutoRandomActiveAtom, false);
    loopRef.current = null;
    startRef.current = null;
    store.set(recordingStateAtom, IDLE_RECORDING_STATE);
    const frameCount = recorder.capturedFrames;
    const filename = await recorder.stop(start.filenameBase);
    if (!filename) {
      toast("動画の書き出しに失敗しました");
      return;
    }
    if (start.config) saveConfig(start.config, start.filenameBase);
    console.log(`[useRecording] Saved ${frameCount} frames`);
    toast(`保存しました: ${filename} / .json`);
  }, [saveConfig, sketchRef, store, toast]);

  const startLoopRecording = useCallback(async () => {
    const periodMs = store.get(autoRandomPeriodMsAtom);
    const total = store.get(targetLoopCountAtom);
    if (!(await startRecording())) return;
    const frameCount = getLoopFrameCount(periodMs, total);
    loopRef.current = { periodMs, frameCount, loopIndex: 0 };
    cycleMsRef.current = 0;
    store.set(isAutoRandomActiveAtom, true);
    store.set(recordingStateAtom, {
      isRecording: true,
      elapsedSeconds: 0,
      loop: { current: 1, total, totalSeconds: frameCount / FRAME_RATE },
    });
  }, [startRecording, store]);

  const toggleAutoRandom = useCallback(
    (isActive: boolean) => {
      cycleMsRef.current = 0;
      store.set(isAutoRandomActiveAtom, isActive);
    },
    [store],
  );

  const getAutoRandomProgress = useCallback(
    () =>
      store.get(isAutoRandomActiveAtom)
        ? Math.min(
            1,
            cycleMsRef.current / store.get(autoRandomPeriodMsAtom),
          )
        : 0,
    [store],
  );

  const handleBeforeRender = useCallback(
    (elapsedMs: number) => {
      const loop = loopRef.current;
      if (loop) {
        const frameIndex = sketchRef.current?.recorder.capturedFrames ?? 0;
        const loopIndex = getLoopIndex(frameIndex, loop.periodMs);
        cycleMsRef.current =
          (frameIndex * 1000) / FRAME_RATE - loopIndex * loop.periodMs;
        if (loopIndex > loop.loopIndex) {
          loop.loopIndex = loopIndex;
          advanceAutoRandom();
          store.set(recordingStateAtom, (state) => ({
            ...state,
            loop: state.loop && { ...state.loop, current: loopIndex + 1 },
          }));
        }
        return;
      }
      if (!store.get(isAutoRandomActiveAtom)) return;
      cycleMsRef.current += elapsedMs;
      const periodMs = store.get(autoRandomPeriodMsAtom);
      if (cycleMsRef.current >= periodMs) {
        cycleMsRef.current %= periodMs;
        advanceAutoRandom();
      }
    },
    [advanceAutoRandom, sketchRef, store],
  );

  const handleFrameCaptured = useCallback(() => {
    const frameCount = sketchRef.current?.recorder.capturedFrames ?? 0;
    if (loopRef.current && frameCount >= loopRef.current.frameCount) {
      void stopRecording();
      return;
    }
    if (frameCount % ELAPSED_UPDATE_FRAMES === 0) {
      store.set(recordingStateAtom, (state) => ({
        ...state,
        elapsedSeconds: frameCount / FRAME_RATE,
      }));
    }
  }, [sketchRef, stopRecording, store]);

  return {
    startRecording,
    stopRecording,
    startLoopRecording,
    toggleAutoRandom,
    getAutoRandomProgress,
    handleBeforeRender,
    handleFrameCaptured,
  };
}
