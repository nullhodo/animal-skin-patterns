import { describe, expect, it } from "vitest";
import { PALETTES } from "../constants/palettes";
import { ANIMALS } from "../constants/parameters";
import { createSeededRandom } from "../utils/random";
import {
  assignPaletteColors,
  generateGradientPalette,
  getLuminance,
  upsertCustomPalette,
} from "./palette";

describe("assignPaletteColors", () => {
  it("どのパレットでも、地色を模様と差し色に使わない", () => {
    const random = createSeededRandom(1);
    PALETTES.forEach((palette, index) => {
      for (const { type } of ANIMALS) {
        const backgrounds = [
          undefined,
          ...palette.colors.map(({ hex }) => hex),
        ];
        for (const backgroundHex of backgrounds) {
          for (const source of [undefined, random]) {
            const colors = assignPaletteColors(palette, index, type, {
              backgroundHex,
              random: source,
            });
            if (backgroundHex) {
              expect(colors.background).toBe(backgroundHex.toUpperCase());
            }
            expect(colors.pattern).toBeTruthy();
            expect(colors.pattern).not.toBe(colors.background);
            expect(colors.accent).not.toBe(colors.background);
          }
        }
      }
    });
  });

  it("わに革の溝は、パレットで一番暗い色になる", () => {
    for (const [index, palette] of PALETTES.entries()) {
      const { background } = assignPaletteColors(
        palette,
        index,
        "crocodile",
      );
      const darkest = Math.min(
        ...palette.colors.map(({ hex }) => getLuminance(hex)),
      );
      expect(getLuminance(background)).toBe(darkest);
    }
  });
});

describe("generateGradientPalette", () => {
  it("1色から、重複のない5色を作る", () => {
    for (const seedHex of ["#E8671A", "#000000", "#FFFFFF"]) {
      const { colors } = generateGradientPalette(seedHex, 30);
      expect(new Set(colors.map(({ hex }) => hex)).size).toBe(5);
    }
  });

  it("生成したパレットは、一覧に1つだけ残る", () => {
    const first = upsertCustomPalette(
      PALETTES,
      generateGradientPalette("#FF0000", 30),
    );
    const second = upsertCustomPalette(
      first.palettes,
      generateGradientPalette("#0000FF", 30),
    );
    expect(second.palettes).toHaveLength(PALETTES.length + 1);
    expect(second.palettes[second.index].title).toContain("#0000FF");
  });
});
