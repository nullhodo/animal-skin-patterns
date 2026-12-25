import { useStore } from "jotai";
import { type MutableRefObject, useCallback } from "react";
import {
  buildConfigFile,
  buildFilenameBase,
  parseConfigFile,
  resolveExportSize,
} from "../core/config";
import type { SkinSketch } from "../core/skinSketch";
import { palettesAtom, randomTargetsAtom } from "../state/sketchStore";
import type { SketchConfigFile, SketchParameters } from "../types/sketch";
import { downloadBlob } from "../utils/download";
import { useToast } from "./useToast";

export interface ConfigIO {
  /** 今の状態を、JSONに保存する形で取り出す */
  captureConfig: (
    width: number,
    height: number,
  ) => SketchConfigFile | null;
  saveConfig: (config: SketchConfigFile, filenameBase: string) => void;
  exportJson: () => void;
  exportImage: () => Promise<void>;
  importJson: (file: File) => Promise<void>;
}

/** 画像とJSONの書き出し、JSONの読み込みを受け持つ */
export function useConfigIO(
  sketchRef: MutableRefObject<SkinSketch | null>,
  parametersRef: MutableRefObject<SketchParameters>,
  commit: (next: SketchParameters, recordUndo: boolean) => void,
): ConfigIO {
  const store = useStore();
  const toast = useToast();

  const captureConfig = useCallback<ConfigIO["captureConfig"]>(
    (width, height) => {
      const sketch = sketchRef.current;
      if (!sketch) return null;
      const parameters = parametersRef.current;
      const { paletteIndex } = parameters.colors[parameters.animalType];
      return buildConfigFile({
        resolution: { width, height },
        canvasSize: sketch.getCanvasSize(),
        paletteTitle: store.get(palettesAtom)[paletteIndex]?.title ?? "",
        timeSeconds: sketch.timeSeconds,
        growthSteps: sketch.growthSteps,
        parameters,
        randomTargets: store.get(randomTargetsAtom),
      });
    },
    [parametersRef, sketchRef, store],
  );

  const saveConfig = useCallback<ConfigIO["saveConfig"]>(
    (config, filenameBase) =>
      downloadBlob(
        new Blob([JSON.stringify(config, null, 2)], {
          type: "application/json",
        }),
        `${filenameBase}.json`,
      ),
    [],
  );

  const exportJson = useCallback(() => {
    const size = sketchRef.current?.getCanvasSize();
    if (!size) return;
    const config = captureConfig(size.width, size.height);
    if (config) saveConfig(config, buildFilenameBase(size));
  }, [captureConfig, saveConfig, sketchRef]);

  const exportImage = useCallback(async () => {
    const sketch = sketchRef.current;
    if (!sketch) return;
    if (sketch.recorder.isRecording) {
      toast("録画中は画像を書き出せません");
      return;
    }
    const size = resolveExportSize(sketch.getCanvasSize());
    const filenameBase = buildFilenameBase(size);
    const config = captureConfig(size.width, size.height);
    try {
      await sketch.exportJpg(size.width, size.height, filenameBase);
      if (config) saveConfig(config, filenameBase);
      toast(`保存しました: ${filenameBase}.jpg / .json`);
    } catch (error) {
      console.error("[useConfigIO] Image export failed", error);
      toast("画像の書き出しに失敗しました");
    }
  }, [captureConfig, saveConfig, sketchRef, toast]);

  const importJson = useCallback(
    async (file: File) => {
      const result = parseConfigFile(await file.text());
      if (!result.ok) {
        toast(result.error);
        return;
      }
      commit(result.parameters, true);
      sketchRef.current?.restoreProgress(result);
      store.set(randomTargetsAtom, result.randomTargets);
      toast(`${file.name} を読み込みました`);
    },
    [commit, sketchRef, store, toast],
  );

  return {
    captureConfig,
    saveConfig,
    exportJson,
    exportImage,
    importJson,
  };
}
