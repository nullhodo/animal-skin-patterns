import type {
  AnimalColors,
  AnimalType,
  ColorPalette,
} from "../types/sketch";
import { hexToRgb, hslToHex, rgbToHsl } from "../utils/color";
import { type RandomSource, shuffle } from "../utils/random";

/** 地色と模様の明るさ (0〜1) が、これ以上離れていれば見分けられる */
const READABLE_LUMINANCE_GAP = 0.22;

/** 色の明るさを0〜1で返す */
export function getLuminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex);
  return (red * 0.299 + green * 0.587 + blue * 0.114) / 255;
}

/** 明るさの差を返す */
const getLuminanceGap = (firstHex: string, secondHex: string) =>
  Math.abs(getLuminance(firstHex) - getLuminance(secondHex));

interface AssignOptions {
  /** 地色に使う色。省略するとパレットから決める */
  backgroundHex?: string;
  /** 渡すと、割り当てをシャッフルする */
  random?: RandomSource;
}

/**
 * パレットの色を地色・模様・差し色に割り当てる
 * 地色は模様と差し色に使わず、模様は地色と明るさの離れた色を選ぶ
 */
export function assignPaletteColors(
  palette: ColorPalette,
  paletteIndex: number,
  animalType: AnimalType,
  { backgroundHex, random }: AssignOptions = {},
): AnimalColors {
  const paletteHexes = [
    ...new Set(palette.colors.map(({ hex }) => hex.toUpperCase())),
  ];

  let background = backgroundHex?.toUpperCase();
  if (!background || !paletteHexes.includes(background)) {
    if (animalType === "crocodile") {
      // 溝は影になるので、一番暗い色にする
      background = [...paletteHexes].sort(
        (first, second) => getLuminance(first) - getLuminance(second),
      )[0];
    } else {
      background = random
        ? paletteHexes[Math.floor(random() * paletteHexes.length)]
        : paletteHexes[0];
    }
  }

  const backgroundColor = background;
  let candidates = paletteHexes.filter((hex) => hex !== backgroundColor);
  if (random) candidates = shuffle(candidates, random);

  const byContrast = [...candidates].sort(
    (first, second) =>
      getLuminanceGap(second, backgroundColor) -
      getLuminanceGap(first, backgroundColor),
  );
  const pattern =
    candidates.find(
      (hex) =>
        getLuminanceGap(hex, backgroundColor) >= READABLE_LUMINANCE_GAP,
    ) ?? byContrast[0];
  const accent = candidates.find((hex) => hex !== pattern) ?? pattern;

  return { paletteIndex, background: backgroundColor, pattern, accent };
}

/** 1色の色相・彩度・明度を少しずつ変えて、まとまりのある5色を作る */
export function generateGradientPalette(
  seedHex: string,
  hueSpread: number,
): ColorPalette {
  const [hue, saturation] = rgbToHsl(...hexToRgb(seedHex));
  // 無彩色を選んだときは、色味を足さない
  const chroma = saturation < 4 ? 0 : 1;
  const variations = [
    { hueShift: 0.4, saturationScale: 0.7, lightness: 88 },
    { hueShift: -0.6, saturationScale: 0.8, lightness: 14 },
    { hueShift: 0.2, saturationScale: 0.9, lightness: 66 },
    { hueShift: 0, saturationScale: 1, lightness: 48 },
    { hueShift: -0.3, saturationScale: 0.95, lightness: 30 },
  ];
  return {
    title: `${seedHex.toUpperCase()} から生成`,
    comment: "1色から作ったパレット",
    isCustomGradient: true,
    colors: variations.map(
      ({ hueShift, saturationScale, lightness }, index) => {
        const hex = hslToHex(
          hue + hueShift * hueSpread * chroma,
          saturation * saturationScale,
          lightness,
        );
        return { name: `Color ${index + 1}`, hex, rgb: hexToRgb(hex) };
      },
    ),
  };
}

/** 生成したパレットを一覧に加える。前に生成したものがあれば置き換える */
export function upsertCustomPalette(
  palettes: readonly ColorPalette[],
  palette: ColorPalette,
): { palettes: ColorPalette[]; index: number } {
  const others = palettes.filter((item) => !item.isCustomGradient);
  return { palettes: [...others, palette], index: others.length };
}

/** パレットの色を帯状に並べたCSSのグラデーションを返す */
export function getPaletteBandGradient({ colors }: ColorPalette): string {
  const stops = colors.map(({ hex }, index) => {
    const start = ((index / colors.length) * 100).toFixed(1);
    const end = (((index + 1) / colors.length) * 100).toFixed(1);
    return `${hex} ${start}%, ${hex} ${end}%`;
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}
