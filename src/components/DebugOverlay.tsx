import { useAtomValue } from "jotai";
import type React from "react";
import {
  debugFpsAtom,
  isDebugModeAtom,
  sketchParametersAtom,
} from "../state/sketchStore";

/** デバッグ情報。どの模様の上でも読めるよう、白い字に黒い縁を付ける */
export const DebugOverlay: React.FC = () => {
  const isDebug = useAtomValue(isDebugModeAtom);
  const fps = useAtomValue(debugFpsAtom);
  const { animalType, randomSeedValue } = useAtomValue(
    sketchParametersAtom,
  );
  if (!isDebug) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-30 font-mono text-sm font-bold text-right text-white pointer-events-none"
      style={{ WebkitTextStroke: "3px black", paintOrder: "stroke fill" }}
    >
      <div>{fps} fps</div>
      <div>{animalType}</div>
      <div>seed {randomSeedValue}</div>
    </div>
  );
};
