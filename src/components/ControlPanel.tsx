import { AnimatePresence, motion } from "framer-motion";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  BugIcon,
  ChevronRightIcon,
  DicesIcon,
  Redo2Icon,
  SettingsIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import type React from "react";
import type { SketchController } from "../hooks/useSketchController";
import {
  historyAtom,
  isDebugModeAtom,
  isIdleCollapsedAtom,
  isPanelOpenAtom,
  isRandomTargetsDrawerOpenAtom,
} from "../state/sketchStore";
import { RandomTargetsDrawer } from "./drawers/RandomTargetsDrawer";
import { AnimalSection } from "./sections/AnimalSection";
import { ColorPaletteSection } from "./sections/ColorPaletteSection";
import { ExportSection } from "./sections/ExportSection";
import { LoopSection } from "./sections/LoopSection";
import { ParameterSections } from "./sections/ParameterSections";
import { ShortcutsSection } from "./sections/ShortcutsSection";
import { Keycap } from "./ui/Keycap";
import { buttonPrimary, buttonSecondary } from "./ui/Section";

interface Props {
  controller: SketchController;
}

/** 左側の操作パネルと、開閉ボタン */
export const ControlPanel: React.FC<Props> = ({ controller }) => {
  const [isOpen, setIsOpen] = useAtom(isPanelOpenAtom);
  const setIsIdleCollapsed = useSetAtom(isIdleCollapsedAtom);
  const [isDrawerOpen, setIsDrawerOpen] = useAtom(
    isRandomTargetsDrawerOpenAtom,
  );
  const isDebug = useAtomValue(isDebugModeAtom);
  const history = useAtomValue(historyAtom);

  /** パネルを手動で閉じる */
  const closePanel = () => {
    setIsOpen(false);
    setIsDrawerOpen(false);
    setIsIdleCollapsed(false);
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="パネルを開く"
          aria-label="パネルを開く"
          className="absolute top-4 left-4 z-30 bg-white/70 hover:bg-white/90 text-gray-800 p-2.5 rounded-md shadow-lg backdrop-blur-md border border-white/50 transition flex items-center justify-center cursor-pointer"
        >
          <SettingsIcon className="w-5 h-5" />
        </button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: -400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -400, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute top-4 left-4 bottom-4 right-4 flex items-start gap-3 z-40 pointer-events-none"
          >
            <div className="w-80 max-w-full h-full flex-shrink-0 bg-white/65 backdrop-blur-xl text-gray-900 rounded-md shadow-2xl border border-white/50 flex flex-col overflow-hidden pointer-events-auto">
              <div className="p-3 bg-white/40 border-b border-gray-300/50 space-y-2 flex-shrink-0">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={controller.randomize}
                    title="選んだ対象をランダムに変える"
                    className={`${buttonPrimary} flex-1 py-2`}
                  >
                    <DicesIcon className="w-4 h-4" /> ランダム
                    <Keycap isInverted>Space</Keycap>
                  </button>
                  <button
                    type="button"
                    onClick={closePanel}
                    title="パネルを閉じる"
                    aria-label="パネルを閉じる"
                    className={`${buttonSecondary} w-8`}
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen((wasOpen) => !wasOpen)}
                    title="ランダムに変える項目を選ぶ"
                    aria-expanded={isDrawerOpen}
                    className={`${buttonSecondary} flex-1 py-1.5`}
                  >
                    ランダム対象
                    <ChevronRightIcon
                      className={`w-3.5 h-3.5 transition-transform ${isDrawerOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    disabled={history.undo.length === 0}
                    onClick={controller.undo}
                    title="元に戻す"
                    aria-label="元に戻す"
                    className={`${buttonSecondary} w-8`}
                  >
                    <Undo2Icon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={history.redo.length === 0}
                    onClick={controller.redo}
                    title="やり直す"
                    aria-label="やり直す"
                    className={`${buttonSecondary} w-8`}
                  >
                    <Redo2Icon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={controller.toggleDebug}
                    title="模様の骨組みを線で表示する"
                    aria-label="デバッグ表示"
                    aria-pressed={isDebug}
                    className={`${buttonSecondary} w-8 ${isDebug ? "!bg-gray-900 !text-white" : ""}`}
                  >
                    <BugIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar text-xs">
                <AnimalSection controller={controller} />
                <ColorPaletteSection controller={controller} />
                <ParameterSections controller={controller} />
                <LoopSection controller={controller} />
                <ExportSection controller={controller} />
                <ShortcutsSection />
              </div>
            </div>
            <RandomTargetsDrawer />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
