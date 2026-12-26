import { useStore } from "jotai";
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { MAX_HISTORY_DEPTH } from "../constants/parameters";
import { recordHistory, redoHistory, undoHistory } from "../core/history";
import {
  assignPaletteColors,
  generateGradientPalette,
  upsertCustomPalette,
} from "../core/palette";
import { randomizeParameters } from "../core/randomizer";
import {
  historyAtom,
  palettesAtom,
  randomTargetsAtom,
  sketchParametersAtom,
} from "../state/sketchStore";
import type {
  AnimalType,
  ColorRole,
  NumericParamKey,
  PatternMethod,
  SketchParameters,
} from "../types/sketch";
import { type RandomSource, createSeededRandom } from "../utils/random";
import { useToast } from "./useToast";

/** ホイールなど、押さずに続けた変更を1つにまとめる間隔 (ms) */
const EDIT_GROUP_MS = 600;

export interface ParameterEditing {
  commit: (next: SketchParameters, recordUndo: boolean) => void;
  setNumber: (key: NumericParamKey, value: number) => void;
  selectAnimal: (animalType: AnimalType) => void;
  selectMethod: (patternMethod: PatternMethod) => void;
  setColor: (role: ColorRole, hex: string) => void;
  applyPalette: (paletteIndex: number, backgroundHex?: string) => void;
  pickRandomPalette: () => void;
  shufflePaletteColors: () => void;
  generateGradientTheme: (seedHex: string, hueSpread: number) => void;
  randomize: () => void;
  advanceAutoRandom: () => void;
  undo: () => void;
  redo: () => void;
}

/** パラメータの変更と、元に戻す・やり直すの履歴を受け持つ */
export function useParameterEditing(
  parametersRef: MutableRefObject<SketchParameters>,
): ParameterEditing {
  const store = useStore();
  const toast = useToast();
  // 直前の変更。同じ操作の続きかどうかの判定に使う
  const lastEditRef = useRef({ key: "", pressId: 0, time: 0 });
  const pressRef = useRef({ id: 0, isDown: false });

  useEffect(() => {
    const handleDown = () => {
      pressRef.current = { id: pressRef.current.id + 1, isDown: true };
    };
    const handleUp = () => {
      pressRef.current.isDown = false;
    };
    window.addEventListener("pointerdown", handleDown, true);
    window.addEventListener("pointerup", handleUp, true);
    window.addEventListener("pointercancel", handleUp, true);
    return () => {
      window.removeEventListener("pointerdown", handleDown, true);
      window.removeEventListener("pointerup", handleUp, true);
      window.removeEventListener("pointercancel", handleUp, true);
    };
  }, []);

  const commit = useCallback<ParameterEditing["commit"]>(
    (next, recordUndo) => {
      if (recordUndo) {
        store.set(
          historyAtom,
          recordHistory(
            store.get(historyAtom),
            parametersRef.current,
            MAX_HISTORY_DEPTH,
          ),
        );
      }
      parametersRef.current = next;
      store.set(sketchParametersAtom, next);
    },
    [parametersRef, store],
  );

  /** 連続する変更を、1回の操作につき1つの履歴にまとめて反映する */
  const commitContinuous = useCallback(
    (key: string, next: SketchParameters) => {
      const press = pressRef.current;
      const last = lastEditRef.current;
      const now = performance.now();
      const isSameEdit =
        last.key === key &&
        last.pressId === press.id &&
        (press.isDown || now - last.time < EDIT_GROUP_MS);
      lastEditRef.current = { key, pressId: press.id, time: now };
      commit(next, !isSameEdit);
    },
    [commit],
  );

  const setNumber = useCallback<ParameterEditing["setNumber"]>(
    (key, value) =>
      commitContinuous(key, { ...parametersRef.current, [key]: value }),
    [commitContinuous, parametersRef],
  );

  const selectAnimal = useCallback<ParameterEditing["selectAnimal"]>(
    (animalType) => {
      if (animalType === parametersRef.current.animalType) return;
      commit({ ...parametersRef.current, animalType }, true);
    },
    [commit, parametersRef],
  );

  const selectMethod = useCallback<ParameterEditing["selectMethod"]>(
    (patternMethod) => {
      const current = parametersRef.current;
      const { animalType, patternMethods } = current;
      if (patternMethod === patternMethods[animalType]) return;
      commit(
        {
          ...current,
          patternMethods: {
            ...patternMethods,
            [animalType]: patternMethod,
          },
        },
        true,
      );
    },
    [commit, parametersRef],
  );

  const setColor = useCallback<ParameterEditing["setColor"]>(
    (role, hex) => {
      const current = parametersRef.current;
      const { animalType, colors } = current;
      commitContinuous(`color-${role}`, {
        ...current,
        colors: {
          ...colors,
          [animalType]: { ...colors[animalType], [role]: hex },
        },
      });
    },
    [commitContinuous, parametersRef],
  );

  /** パレットの色を、今の動物に割り当てる */
  const assignPalette = useCallback(
    (
      paletteIndex: number,
      options: { backgroundHex?: string; random?: RandomSource } = {},
    ) => {
      const current = parametersRef.current;
      const { animalType, colors } = current;
      const palettes = store.get(palettesAtom);
      const index = palettes[paletteIndex] ? paletteIndex : 0;
      commit(
        {
          ...current,
          colors: {
            ...colors,
            [animalType]: assignPaletteColors(
              palettes[index],
              index,
              animalType,
              options,
            ),
          },
        },
        true,
      );
    },
    [commit, parametersRef, store],
  );

  const applyPalette = useCallback<ParameterEditing["applyPalette"]>(
    (paletteIndex, backgroundHex) =>
      assignPalette(paletteIndex, { backgroundHex }),
    [assignPalette],
  );

  const pickRandomPalette = useCallback(() => {
    const { length } = store.get(palettesAtom);
    assignPalette(Math.floor(Math.random() * length), {
      random: Math.random,
    });
  }, [assignPalette, store]);

  const shufflePaletteColors = useCallback(() => {
    const { animalType, colors } = parametersRef.current;
    const { paletteIndex } = colors[animalType];
    const palettes = store.get(palettesAtom);
    const palette = palettes[paletteIndex] ?? palettes[0];
    // わに革も含めて、地色から選び直す
    const hexes = palette.colors.map(({ hex }) => hex);
    assignPalette(paletteIndex, {
      backgroundHex: hexes[Math.floor(Math.random() * hexes.length)],
      random: Math.random,
    });
  }, [assignPalette, parametersRef, store]);

  const generateGradientTheme = useCallback<
    ParameterEditing["generateGradientTheme"]
  >(
    (seedHex, hueSpread) => {
      const { palettes, index } = upsertCustomPalette(
        store.get(palettesAtom),
        generateGradientPalette(seedHex, hueSpread),
      );
      store.set(palettesAtom, palettes);
      assignPalette(index);
    },
    [assignPalette, store],
  );

  const randomize = useCallback(() => {
    commit(
      randomizeParameters(
        parametersRef.current,
        store.get(randomTargetsAtom),
        store.get(palettesAtom),
      ),
      true,
    );
  }, [commit, parametersRef, store]);

  /** 今の乱数シードから次を決める。同じ設定から始めれば同じ順に変わる */
  const advanceAutoRandom = useCallback(() => {
    commit(
      randomizeParameters(
        parametersRef.current,
        store.get(randomTargetsAtom),
        store.get(palettesAtom),
        createSeededRandom(parametersRef.current.randomSeedValue),
      ),
      false,
    );
  }, [commit, parametersRef, store]);

  const undo = useCallback(() => {
    const result = undoHistory(
      store.get(historyAtom),
      parametersRef.current,
    );
    if (!result) {
      toast("これ以上は元に戻せません");
      return;
    }
    store.set(historyAtom, result.history);
    commit(result.state, false);
  }, [commit, parametersRef, store, toast]);

  const redo = useCallback(() => {
    const result = redoHistory(
      store.get(historyAtom),
      parametersRef.current,
    );
    if (!result) {
      toast("やり直せる操作がありません");
      return;
    }
    store.set(historyAtom, result.history);
    commit(result.state, false);
  }, [commit, parametersRef, store, toast]);

  return {
    commit,
    setNumber,
    selectAnimal,
    selectMethod,
    setColor,
    applyPalette,
    pickRandomPalette,
    shufflePaletteColors,
    generateGradientTheme,
    randomize,
    advanceAutoRandom,
    undo,
    redo,
  };
}
