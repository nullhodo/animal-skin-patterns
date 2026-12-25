import { useAtomValue } from "jotai";
import {
  DownloadIcon,
  FileDownIcon,
  FileUpIcon,
  ImageDownIcon,
  SquareIcon,
  VideoIcon,
} from "lucide-react";
import type React from "react";
import { useRef } from "react";
import type { SketchController } from "../../hooks/useSketchController";
import { recordingStateAtom } from "../../state/sketchStore";
import { Keycap } from "../ui/Keycap";
import { Section, buttonPrimary, buttonSecondary } from "../ui/Section";

interface Props {
  controller: SketchController;
}

/** 画像・動画・JSONの書き出しと、JSONの読み込み */
export const ExportSection: React.FC<Props> = ({ controller }) => {
  const { isRecording } = useAtomValue(recordingStateAtom);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <Section
      icon={<DownloadIcon className="w-4 h-4 text-gray-700" />}
      title="書き出し"
    >
      <button
        type="button"
        disabled={isRecording}
        onClick={() => void controller.exportImage()}
        title="今の絵を、短辺2160px以上のJPGと同じ名前のJSONで保存する"
        className={`${buttonPrimary} w-full py-2`}
      >
        <ImageDownIcon className="w-4 h-4" /> 画像を保存
        <Keycap isInverted>P</Keycap>
      </button>
      {isRecording ? (
        <button
          type="button"
          onClick={() => void controller.stopRecording()}
          title="録画を止めて、MP4と同じ名前のJSONを保存する"
          className={`${buttonSecondary} w-full py-2`}
        >
          <SquareIcon className="w-4 h-4" /> 録画を停止
          <Keycap>S</Keycap>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void controller.startRecording()}
          title="画面と同じ解像度で、60fpsのMP4を録画する"
          className={`${buttonSecondary} w-full py-2`}
        >
          <VideoIcon className="w-4 h-4" /> 録画を開始
          <Keycap>R</Keycap>
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={controller.exportJson}
          title="今の設定をJSONで保存する"
          className={`${buttonSecondary} py-2`}
        >
          <FileDownIcon className="w-4 h-4" /> JSONを保存
        </button>
        <button
          type="button"
          disabled={isRecording}
          onClick={() => fileInputRef.current?.click()}
          title="保存したJSONを読み込み、同じ絵を再現する"
          className={`${buttonSecondary} py-2`}
        >
          <FileUpIcon className="w-4 h-4" /> JSONを読み込む
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        aria-label="設定のJSONファイル"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void controller.importJson(file);
          event.target.value = "";
        }}
        className="hidden"
      />
    </Section>
  );
};
