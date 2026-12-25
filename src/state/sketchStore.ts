import { atom } from "jotai";
import { PALETTES } from "../constants/palettes";
import {
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
} from "../constants/parameters";
import { type HistoryState, createHistory } from "../core/history";
import type {
  ColorPalette,
  RandomTargets,
  SketchParameters,
} from "../types/sketch";

export const sketchParametersAtom =
  atom<SketchParameters>(DEFAULT_PARAMETERS);

/** プリセットと、1色から生成したパレット */
export const palettesAtom = atom<ColorPalette[]>([...PALETTES]);

export const historyAtom = atom<HistoryState<SketchParameters>>(
  createHistory<SketchParameters>(),
);

export const randomTargetsAtom = atom<RandomTargets>(
  DEFAULT_RANDOM_TARGETS,
);

export const isPanelOpenAtom = atom<boolean>(true);
/** 無操作で自動的に閉じたとき true */
export const isIdleCollapsedAtom = atom<boolean>(false);
export const isRandomTargetsDrawerOpenAtom = atom<boolean>(false);

export const isDebugModeAtom = atom<boolean>(false);
export const debugFpsAtom = atom<number>(60);

interface RecordingState {
  isRecording: boolean;
  /** 録画したフレーム数から求めた秒数 */
  elapsedSeconds: number;
  /** ループ録画でなければ null */
  loop: { current: number; total: number; totalSeconds: number } | null;
}

export const IDLE_RECORDING_STATE: RecordingState = {
  isRecording: false,
  elapsedSeconds: 0,
  loop: null,
};

export const recordingStateAtom = atom<RecordingState>(
  IDLE_RECORDING_STATE,
);

/** 一定周期のランダム変化。1周期を1ループとする */
export const isAutoRandomActiveAtom = atom<boolean>(false);
export const autoRandomPeriodMsAtom = atom<number>(2500);
export const targetLoopCountAtom = atom<number>(3);

interface ToastMessage {
  id: number;
  message: string;
}
export const toastAtom = atom<ToastMessage | null>(null);
