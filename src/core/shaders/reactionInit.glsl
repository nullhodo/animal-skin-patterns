// 反応拡散の初期状態と、場所ごとの条件を作る
layout(location = 1) out vec4 outGuide;

void main() {
  vec2 cell = gl_FragCoord.xy;
  vec2 p = (cell - 0.5 * uGridSize) / uCellsPerUnit;

  // 3x3マスの種を、ばらばらの場所にまく
  // 鱗は隙間なく埋めたいので、種を多くする
  float density = uAnimal == 1 ? 0.012 : 0.003;
  float seeded = 0.0;
  int size = int(uGridSize);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 neighbor = (ivec2(cell) + ivec2(x, y) + size) % size;
      seeded = max(seeded, step(hash3(neighbor, 501).x, density));
    }
  }

  // xy: 拡散が弱まる向き、z: 拡散の速さ、w: 分解の速さのずれ
  vec4 guide = vec4(0.0, 0.0, 1.0, 0.0);
  vec3 large = tileNoise(cell, 6, 502);
  vec3 small = tileNoise(cell, 15, 503);
  if (uAnimal == 0) {
    float angle = ((large.x - 0.5) * 3.4 + (small.x - 0.5) * 0.9) * uStripeCurve;
    float amount = mix(0.42, 0.06, uStripeBranch);
    guide.xy = amount * vec2(cos(2.0 * angle), sin(2.0 * angle));
  } else if (uAnimal == 1) {
    float fineness = mix(reactionFlankFineness(), 1.0, reactionBelly(p));
    guide.z = (1.0 - uScaleIrregularity * 0.6 * small.x) / (fineness * fineness);
    // これより遅いと、格子の向きに沿った跡が出る
    guide.z = max(guide.z, 0.24);
  } else if (uAnimal == 2) {
    guide.z = 1.0 - uRosetteDistortion * 0.75 * tileNoise(cell, 22, 504).x;
  } else {
    float band = mix(0.5, reactionBand(p), uBandStrength);
    guide.z = 0.42 * mix(0.75, 1.25, tileNoise(cell, 30, 506).x);
    guide.w = mix(0.0045, 0.0, uSpotDensity) - 0.0016 * (band - 0.5);
    guide.w += (tileNoise(cell, 40, 505).x - 0.5) * 0.005;
  }

  outColor = vec4(1.0 - seeded * 0.5, seeded * 0.6, 1.0, 0.0);
  outGuide = guide;
}
