import { useAtomValue, useStore } from "jotai";
import { type RefObject, useEffect, useRef } from "react";
import { SkinSketch } from "../core/skinSketch";
import {
  debugFpsAtom,
  isDebugModeAtom,
  sketchParametersAtom,
} from "../state/sketchStore";
import { type ConfigIO, useConfigIO } from "./useConfigIO";
import {
  type ParameterEditing,
  useParameterEditing,
} from "./useParameterEditing";
import { type Recording, useRecording } from "./useRecording";

export interface SketchController
  extends ParameterEditing,
    ConfigIO,
    Recording {
  toggleDebug: () => void;
  /** 反応拡散の模様を最初から育て直す */
  restartGrowth: () => void;
}

/** スケッチと状態をつなぎ、画面からできる操作をまとめて返す */
export function useSketchController(
  containerRef: RefObject<HTMLDivElement | null>,
): SketchController {
  const store = useStore();
  const parameters = useAtomValue(sketchParametersAtom);
  const parametersRef = useRef(parameters);
  const sketchRef = useRef<SkinSketch | null>(null);

  const editing = useParameterEditing(parametersRef);
  const configIO = useConfigIO(sketchRef, parametersRef, editing.commit);
  const recording = useRecording(
    sketchRef,
    configIO,
    editing.advanceAutoRandom,
  );
  const recordingRef = useRef(recording);
  recordingRef.current = recording;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const sketch = new SkinSketch(container, {
      getParameters: () => parametersRef.current,
      isDebug: () => store.get(isDebugModeAtom),
      onBeforeRender: (elapsedMs) =>
        recordingRef.current.handleBeforeRender(elapsedMs),
      onFrameCaptured: () => recordingRef.current.handleFrameCaptured(),
      onFps: (fps) => store.set(debugFpsAtom, fps),
    });
    sketchRef.current = sketch;
    return () => {
      sketch.remove();
      sketchRef.current = null;
    };
  }, [containerRef, store]);

  return {
    ...editing,
    ...configIO,
    ...recording,
    restartGrowth: () => sketchRef.current?.restartGrowth(),
    toggleDebug: () => store.set(isDebugModeAtom, (isDebug) => !isDebug),
  };
}
