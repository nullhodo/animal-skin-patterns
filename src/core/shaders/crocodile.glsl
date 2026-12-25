const vec2 BELLY_SCALE = vec2(0.135, 0.118);

struct ScaleSearch {
  vec2 nearest;
  float nearestDistance;
  float size;
  float isBelly;
  vec3 random;
  float edgeSum;
  vec2 edgeGradient;
};

// 腹に並ぶ四角い鱗の中心
vec2 bellyPoint(ivec2 cell, out bool isUsed, out vec3 random) {
  random = hash3(cell, 201);
  int halfColumns = int(uBellyColumns * 0.5 + 0.5);
  isUsed = cell.x >= -halfColumns && cell.x < halfColumns;
  vec2 jitter = (random.xy - 0.5) * vec2(0.55, 0.3) * uScaleIrregularity;
  return (vec2(cell) + 0.5 + jitter + sway(random, 0.035)) * BELLY_SCALE;
}

// 脇に並ぶ丸い鱗の中心
vec2 flankPoint(ivec2 cell, float size, out bool isUsed, out vec3 random) {
  random = hash3(cell, 211);
  float stagger = (cell.y & 1) == 0 ? 0.25 : -0.25;
  vec2 jitter = (random.xy - 0.5) * 0.95 * uScaleIrregularity;
  vec2 point = (vec2(cell) + 0.5 + vec2(stagger, 0.0) + jitter + sway(random, 0.05)) * size;
  float border = floor(uBellyColumns * 0.5 + 0.5) * BELLY_SCALE.x;
  isUsed = border < 0.01 || abs(point.x) > border + size * 0.32;
  return point;
}

// 一番近い鱗の候補を更新する
void considerNearest(inout ScaleSearch search, vec2 p, vec2 point, float size, float isBelly, vec3 random) {
  float d = distance(p, point);
  if (d < search.nearestDistance) {
    search.nearestDistance = d;
    search.nearest = point;
    search.size = size;
    search.isBelly = isBelly;
    search.random = random;
  }
}

// 隣の鱗との境目までの距離を、角が丸くなるように足し合わせる
void considerEdge(inout ScaleSearch search, vec2 p, vec2 point, float roundness) {
  vec2 between = point - search.nearest;
  float gap = length(between);
  if (gap < 1e-5) return;
  vec2 direction = between / gap;
  float d = dot(0.5 * (point + search.nearest) - p, direction);
  float weight = exp(-d / roundness);
  search.edgeSum += weight;
  search.edgeGradient -= weight * direction;
}

// 表面の細かいしわの高さ。0に近いほど深い
float wrinkleHeight(vec2 p) {
  float crease = abs(gradientNoise(mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(30.0, 44.0), 232));
  float pore = gradientNoise(mat2(0.6, 0.8, -0.8, 0.6) * p * 95.0, 233);
  return smoothstep(0.0, 0.3, crease) + pore * 0.6;
}

// 細かいしわの傾きを、高さの差から求める
vec2 wrinkleSlopeAt(vec2 p, float height) {
  const float stepSize = 0.0016;
  return vec2(
    wrinkleHeight(p + vec2(stepSize, 0.0)) - height,
    wrinkleHeight(p + vec2(0.0, stepSize)) - height
  ) / stepSize;
}

#ifdef IS_REACTION
// 反応拡散のわに革。色素の斑点が材料を使うので、材料は斑点の間で山になる。
// その稜線を溝、稜線に囲まれた谷を鱗とみなす
vec3 shadeCrocodile(vec2 p, vec2 screen) {
  vec2 q = p + (noise3(p * 17.0, 222).xy - 0.5) * 0.01 * uScaleIrregularity;
  ReactionSurface reaction = readReactionSurface(q);
  float belly = reactionBelly(p);
  float size = mix(0.12 / reactionFlankFineness(), 0.12, belly);

  // 山が最も鋭く曲がる向きと、その曲がり具合
  vec3 curve = reaction.curvature;
  float middle = 0.5 * (curve.x + curve.z);
  float spread = length(vec2(0.5 * (curve.x - curve.z), curve.y));
  float sharpness = middle - spread;
  // 2通りの式のうち、長さが0に近づかないほうを使う
  vec2 across = curve.x < curve.z
    ? vec2(sharpness - curve.z, curve.y)
    : vec2(curve.y, sharpness - curve.x);
  across /= max(length(across), 1e-6);
  float climb = dot(reaction.slope, across);
  // 傾きが0になる稜線までの距離
  float depth = sharpness < 0.0 ? abs(climb / sharpness) / size : 1.0;
  // 山がなだらかな場所の溝は浅くする
  float ridge = smoothstep(0.5, 3.0, -sharpness * size * size);
  depth = min(mix(1.0, depth, ridge), 1.0);
  vec2 inward = climb > 0.0 ? -across : across;

  float groove = mix(0.012, 0.11, uGrooveWidth);
  float mask = smoothstep(groove * 0.25, groove, depth);
  float dome = exp(-max(depth - groove * 0.6, 0.0) / 0.12);
  vec2 slope = inward * dome * mask * 1.7;

  float height = wrinkleHeight(p);
  slope += wrinkleSlopeAt(p, height) * uWrinkleStrength * 0.006 * mask;

  float areaTone = fractalNoise(p * 3.0, 241).x - 0.5;
  float cellTone = noise3(p / size, 242).x - 0.5;
  vec3 scaleColor = mix(uAccentColor, uPatternColor, belly);
  scaleColor *= 1.0 + (cellTone * 0.5 + areaTone * 0.8) * uToneVariation;
  scaleColor *= mix(0.62, 1.12, smoothstep(0.0, 0.34, depth));
  scaleColor *= 1.0 - uWrinkleStrength * 0.3 * smoothstep(0.6, 0.0, height);
  vec3 color = mix(uBackgroundColor * 0.75, scaleColor, mask);
  debugDistance = depth * size;
  return applyLight(color, slope, screen, mix(0.1, 1.0, mask));
}
#else
// わに革。大小2種類の格子点を1つのボロノイ図にまとめ、鱗の形を作る
vec3 shadeCrocodile(vec2 p, vec2 screen) {
  vec2 q = p + (noise3(p * 2.1, 221).xy - 0.5) * 0.16 * uScaleIrregularity;
  q += (noise3(p * 17.0, 222).xy - 0.5) * 0.014 * uScaleIrregularity;

  float flankSize = BELLY_SCALE.y / uScaleFineness;
  float border = floor(uBellyColumns * 0.5 + 0.5) * BELLY_SCALE.x;
  bool searchBelly = abs(q.x) < border + BELLY_SCALE.x * 1.5;
  bool searchFlank = border < 0.01 || abs(q.x) > border - BELLY_SCALE.x * 1.2;
  ivec2 bellyCell = ivec2(floor(q / BELLY_SCALE));
  ivec2 flankCell = ivec2(floor(q / flankSize));

  ScaleSearch search;
  search.nearestDistance = 1e3;
  search.nearest = vec2(0.0);
  search.size = flankSize;
  search.isBelly = 0.0;
  search.random = vec3(0.5);
  search.edgeSum = 0.0;
  search.edgeGradient = vec2(0.0);
  bool isUsed;
  vec3 random;

  // 1周目で見つけた中心を覚えておき、2周目で境目を求める
  vec2 points[50];
  int pointCount = 0;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      if (searchBelly) {
        vec2 point = bellyPoint(bellyCell + ivec2(x, y), isUsed, random);
        if (isUsed) {
          considerNearest(search, q, point, BELLY_SCALE.y, 1.0, random);
          points[pointCount++] = point;
        }
      }
      if (searchFlank) {
        vec2 point = flankPoint(flankCell + ivec2(x, y), flankSize, isUsed, random);
        if (isUsed) {
          considerNearest(search, q, point, flankSize, 0.0, random);
          points[pointCount++] = point;
        }
      }
    }
  }

  float roundness = search.size * mix(0.085, 0.045, search.isBelly);
  for (int index = 0; index < pointCount; index++) {
    considerEdge(search, q, points[index], roundness);
  }

  float edge = -roundness * log(max(search.edgeSum, 1e-30));
  vec2 inward = search.edgeGradient / max(search.edgeSum, 1e-30);
  // inwardは境目から鱗の中心へ向かう
  float depth = edge / search.size;
  float groove = mix(0.012, 0.11, uGrooveWidth);
  float mask = smoothstep(groove * 0.25, groove, depth);
  float bevel = mix(0.17, 0.085, search.isBelly);
  float dome = exp(-max(depth - groove * 0.6, 0.0) / bevel);
  vec2 slope = inward * dome * mask * 1.7;

  float height = wrinkleHeight(q);
  slope += wrinkleSlopeAt(q, height) * uWrinkleStrength * 0.006 * mask;

  // 鱗の下寄りにある、感覚器の小さなくぼみ
  vec2 pitCenter = search.nearest + vec2((search.random.x - 0.5) * 0.25, -0.27) * search.size;
  float pitDistance = distance(q, pitCenter) / search.size;
  float pit = smoothstep(0.045, 0.02, pitDistance) * search.isBelly;

  vec3 scaleColor = mix(uAccentColor, uPatternColor, search.isBelly);
  float cellTone = search.random.z - 0.5;
  float areaTone = fractalNoise(p * 3.0, 241).x - 0.5;
  scaleColor *= 1.0 + (cellTone * 0.5 + areaTone * 0.8) * uToneVariation;
  // 縁は染料がたまって濃くなる
  scaleColor *= mix(0.62, 1.12, smoothstep(0.0, 0.34, depth));
  scaleColor *= 1.0 - uWrinkleStrength * 0.3 * smoothstep(0.6, 0.0, height);
  scaleColor *= 1.0 - pit * 0.6;

  vec3 color = mix(uBackgroundColor * 0.75, scaleColor, mask);
  debugDistance = edge;
  return applyLight(color, slope, screen, mix(0.1, 1.0, mask) * (1.0 - pit));
}
#endif
