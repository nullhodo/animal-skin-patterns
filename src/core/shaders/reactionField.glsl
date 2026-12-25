uniform float uCellsPerUnit;
uniform float uGridSize;

// 格子の端どうしがつながるノイズ (0〜1)。periodは一周する格子点の数
vec3 tileNoise(vec2 cell, int period, int salt) {
  vec2 q = cell / uGridSize * float(period);
  ivec2 base = ivec2(floor(q));
  vec2 f = fract(q);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 low = ivec2(mod(vec2(base), float(period)));
  ivec2 high = ivec2(mod(vec2(base + 1), float(period)));
  return mix(
    mix(hash3(low, salt), hash3(ivec2(high.x, low.y), salt), w.x),
    mix(hash3(ivec2(low.x, high.y), salt), hash3(high, salt), w.x),
    w.y
  );
}

// 模様の座標を、反応拡散の格子の座標に変える
vec2 toReactionCell(vec2 p) {
  return p * uCellsPerUnit + 0.5 * uGridSize;
}

// わに革の腹にあたる範囲で1になる
float reactionBelly(vec2 p) {
  float border = floor(uBellyColumns * 0.5 + 0.5) * 0.135;
  return border < 0.01 ? 0.0 : smoothstep(0.05, -0.05, abs(p.x) - border);
}

// 腹の鱗に対する、脇の鱗の細かさ。格子が粗くなりすぎない範囲に抑える
float reactionFlankFineness() {
  return 1.0 + (uScaleFineness - 1.0) * 0.5;
}

// レオパの帯の濃さ。格子の端でもつながる
float reactionBand(vec2 p) {
  vec2 cell = toReactionCell(p);
  float bend = (tileNoise(cell, 5, 511).x - 0.5) * 0.3 + (tileNoise(cell, 19, 512).x - 0.5) * 0.09;
  float wave = sin((cell.y / uGridSize * 5.0 + bend * 1.55) * TAU);
  return smoothstep(-0.15, 0.4, wave);
}
