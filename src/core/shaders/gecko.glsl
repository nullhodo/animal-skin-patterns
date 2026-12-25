struct Granule {
  vec2 center;
  vec2 local;
  float gap;
  vec3 random;
};

// 肌を覆う細かい鱗。中心、中心からの位置、隣との近さを返す
Granule findGranule(vec2 q) {
  ivec2 base = ivec2(floor(q));
  Granule granule;
  float first = 1e3;
  float second = 1e3;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec3 random = hash3(cell, 401);
      float stagger = (cell.y & 1) == 0 ? 0.25 : -0.25;
      vec2 point = vec2(cell) + 0.5 + vec2(stagger, 0.0) + (random.xy - 0.5) * 0.5;
      float d = distance(q, point);
      if (d < first) {
        second = first;
        first = d;
        granule.center = point;
        granule.local = q - point;
        granule.random = random;
      } else {
        second = min(second, d);
      }
    }
  }
  granule.gap = second - first;
  return granule;
}

#ifdef IS_REACTION
// 体を横切る帯の濃さ
float bandAmount(vec2 p) {
  return reactionBand(p);
}

// 黒い斑点の内側で正になる値
float spotField(vec2 p, float band) {
  float level = readReaction(p).y - mix(0.27, 0.07, uSpotSize);
  debugDistance = abs(level) * 0.08;
  return level * 2.5;
}
#else
// 体を横切る帯の濃さ
float bandAmount(vec2 p) {
  float bend = (noise3(p * 1.7, 411).x - 0.5) * 0.3 + (noise3(p * 6.0, 412).x - 0.5) * 0.09;
  return smoothstep(-0.15, 0.4, sin((p.y + bend) * TAU * 1.55 + 0.9));
}

// 黒い斑点の内側で正になる値
float spotField(vec2 p, float band) {
  vec2 q = p + (noise3(p * 11.0, 421).xy - 0.5) * 0.05;
  q = q * 16.0;
  ivec2 base = ivec2(floor(q));
  float field = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec3 random = hash3(cell, 431);
      float presence = hash3(cell, 432).x;
      float density = uSpotDensity * mix(0.95, mix(0.95, 1.35, band), uBandStrength);
      if (presence > density) continue;
      vec2 point = vec2(cell) + 0.5 + (random.xy - 0.5) * 0.8 + sway(random, 0.12);
      float radius = mix(0.18, 0.58, uSpotSize) * mix(0.55, 1.25, random.z);
      vec2 d = q - point;
      // 近くの斑点どうしがつながるように、山を足し合わせる
      field += exp(-dot(d, d) / (radius * radius) * 0.7);
    }
  }
  debugDistance = abs(field - 0.5) * 0.05;
  return field - 0.5;
}
#endif

// レオパ (ヒョウモントカゲモドキ)。色は鱗の粒ごとに決める
vec3 shadeGecko(vec2 p, vec2 screen) {
  float granuleDensity = 100.0 / uGranuleSize;
  Granule granule = findGranule(p * granuleDensity);
  vec2 colorPoint = granule.center / granuleDensity;
  vec3 random = granule.random;
  float seam = smoothstep(0.0, 0.28, granule.gap);
  vec2 slope = -granule.local * 1.15 * seam;
  float shade = mix(0.62, 1.0, seam);

  // 大きな突起は、細かい鱗を押しのけて1粒として盛り上がる
  const float tubercleDensity = 18.0;
  vec2 t = p * tubercleDensity;
  ivec2 base = ivec2(floor(t));
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec3 cellRandom = hash3(cell, 441);
      if (hash3(cell, 442).x > 0.72) continue;
      float stagger = (cell.y & 1) == 0 ? 0.25 : -0.25;
      vec2 point = vec2(cell) + 0.5 + vec2(stagger, 0.0) + (cellRandom.xy - 0.5) * 0.45;
      float radius = 0.36 * uTubercleSize * mix(0.7, 1.15, cellRandom.z);
      vec2 d = t - point;
      float r = length(d) / max(radius, 1e-4);
      if (uTubercleSize < 0.02 || r > 1.18) continue;
      if (r > 1.0) {
        // 突起のまわりの影
        shade *= mix(0.55, 1.0, (r - 1.0) / 0.18);
        continue;
      }
      colorPoint = point / tubercleDensity;
      random = cellRandom;
      slope = -(d / max(radius, 1e-4)) * mix(0.6, 1.2, r);
      shade = mix(1.14, 0.72, r * r * r);
    }
  }

  float band = bandAmount(colorPoint);
  float grainEdge = (random.x - 0.5) * 0.16;
  float spot = smoothstep(-0.05, 0.05, spotField(colorPoint, band) + grainEdge);

  float tone = fractalNoise(p * 2.2, 451).x - 0.5;
  vec3 color = mix(uBackgroundColor, uAccentColor, band * uBandStrength);
  color = mix(color, uPatternColor, spot);
  color *= 1.0 + ((random.y - 0.5) * 0.35 + tone * 0.6) * uToneVariation;
  return applyLight(color * shade, slope, screen, 0.65);
}
