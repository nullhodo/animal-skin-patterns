import { useAtomValue } from "jotai";
import { SquareIcon } from "lucide-react";
import type React from "react";
import { recordingStateAtom } from "../state/sketchStore";
import { Keycap } from "./ui/Keycap";

interface Props {
  onStopRecord: () => void;
}

/** 秒数を 0:00.0 の形にする */
const formatSeconds = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;

/** 録画中の経過秒数と停止ボタン */
export const RecordingOverlay: React.FC<Props> = ({ onStopRecord }) => {
  const { isRecording, elapsedSeconds, loop } =
    useAtomValue(recordingStateAtom);
  if (!isRecording) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-md bg-gray-950/80 backdrop-blur-xl text-white p-2 pl-3 shadow-2xl">
      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
      <span className="font-mono text-sm tabular-nums">
        {formatSeconds(elapsedSeconds)}
        {loop && ` / ${formatSeconds(loop.totalSeconds)}`}
      </span>
      {loop && (
        <span className="text-xs">
          {loop.current} / {loop.total} ループ
        </span>
      )}
      <button
        type="button"
        onClick={onStopRecord}
        title="録画を止めて保存する"
        className="bg-red-600 hover:bg-red-700 text-xs font-bold px-2.5 py-1.5 rounded transition flex items-center gap-1.5 cursor-pointer"
      >
        <SquareIcon className="w-3 h-3 fill-white" /> 停止
        <Keycap isInverted>S</Keycap>
      </button>
    </div>
  );
};
