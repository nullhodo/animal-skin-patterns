import { useAtom, useAtomValue } from "jotai";
import { RepeatIcon, VideoIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef } from "react";
import type { SketchController } from "../../hooks/useSketchController";
import {
  autoRandomPeriodMsAtom,
  isAutoRandomActiveAtom,
  recordingStateAtom,
  targetLoopCountAtom,
} from "../../state/sketchStore";
import { RangeSlider } from "../ui/RangeSlider";
import { Section, buttonSecondary } from "../ui/Section";

interface Props {
  controller: SketchController;
}

/** 今の周期の進み具合。毎フレーム動くのでReactを通さずに描く */
const CycleProgressBar: React.FC<Props> = ({ controller }) => {
  const isActive = useAtomValue(isAutoRandomActiveAtom);
  const barRef = useRef<HTMLDivElement>(null);
  const { getAutoRandomProgress } = controller;

  useEffect(() => {
    let animationId = 0;
    const update = () => {
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${getAutoRandomProgress()})`;
      }
      if (isActive) animationId = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(animationId);
  }, [isActive, getAutoRandomProgress]);

  return (
    <div className="h-1 bg-gray-300/70 overflow-hidden">
      <div
        ref={barRef}
        className="h-full bg-emerald-600 origin-left scale-x-0"
      />
    </div>
  );
};

/** 自動ランダムと、ループ数を決めた録画 */
export const LoopSection: React.FC<Props> = ({ controller }) => {
  const isActive = useAtomValue(isAutoRandomActiveAtom);
  const [periodMs, setPeriodMs] = useAtom(autoRandomPeriodMsAtom);
  const [loopCount, setLoopCount] = useAtom(targetLoopCountAtom);
  const { isRecording, loop } = useAtomValue(recordingStateAtom);
  const isLoopRecording = loop !== null;

  return (
    <Section
      icon={<RepeatIcon className="w-4 h-4 text-gray-700" />}
      title="自動ランダム"
      action={
        <input
          type="checkbox"
          checked={isActive}
          disabled={isLoopRecording}
          onChange={(event) =>
            controller.toggleAutoRandom(event.target.checked)
          }
          title="決めた周期ごとに、ランダム対象を自動で変える"
          aria-label="自動ランダム"
          className="w-4 h-4 accent-emerald-600 cursor-pointer"
        />
      }
    >
      <RangeSlider
        label="周期"
        tooltip="ランダムに変わる間隔。1周期が1ループになる"
        value={periodMs}
        display={`${periodMs} ms`}
        min={500}
        max={8000}
        step={100}
        disabled={isLoopRecording}
        onChange={setPeriodMs}
      />
      <CycleProgressBar controller={controller} />
      <RangeSlider
        label="録画するループ数"
        tooltip="この回数だけ変わったら、録画を自動で止める"
        value={loopCount}
        min={1}
        max={20}
        step={1}
        disabled={isRecording}
        onChange={setLoopCount}
      />
      <button
        type="button"
        disabled={isRecording}
        onClick={() => void controller.startLoopRecording()}
        title="指定したループ数ちょうどで止まる動画を録画する"
        className={`${buttonSecondary} w-full py-2`}
      >
        <VideoIcon className="w-4 h-4" />
        {loopCount} ループを録画
      </button>
    </Section>
  );
};
