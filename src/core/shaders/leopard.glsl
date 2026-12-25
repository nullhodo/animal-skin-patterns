// 斑紋の中心
vec2 rosettePoint(ivec2 cell, out vec3 random) {
  random = hash3(cell, 301);
  float stagger = (cell.y & 1) == 0 ? 0.25 : -0.25;
  vec2 jitter = (random.xy - 0.5) * mix(0.25, 0.8, uRosetteDistortion);
  return vec2(cell) + 0.5 + vec2(stagger, 0.0) + jitter + sway(random, 0.05);
}

#ifdef IS_REACTION
// 反応拡散のヒョウ。1段目の領域の縁に、2段目の色素が輪を作る
vec3 shadeLeopard(vec2 p, vec2 screen) {
  Fur fur = computeFur(screen);
  vec4 state = readReaction(p + fur.offset * 0.4);
  float threshold = mix(0.24, 0.04, uRosetteThickness);
  float mask = smoothstep(threshold - 0.035, threshold + 0.035, state.w);
  float inside = smoothstep(0.2, 0.13, state.y) * reactionReach(state);

  float tone = fractalNoise(p * 1.6, 331).x - 0.5;
  vec3 coat = uBackgroundColor * (1.0 + tone * uToneVariation * 0.7);
  coat = mix(coat, uAccentColor * (1.0 + tone * uToneVariation * 0.4), inside * 0.85);
  vec3 spotColor = uPatternColor * (1.0 + tone * uToneVariation * 0.5);
  debugDistance = abs(state.y - 0.18) * 0.1;
  return applyFur(mix(coat, spotColor, mask), fur);
}
#else
// ヒョウ。ボロノイ図の領域を縮めて輪にし、数か所で切る
vec3 shadeLeopard(vec2 p, vec2 screen) {
  Fur fur = computeFur(screen);
  const vec2 density = vec2(6.2, 7.0);
  vec2 q = p * density;
  q += (noise3(q * 1.4, 311).xy - 0.5) * 0.75 * uRosetteDistortion;
  q += (noise3(q * 4.6, 312).xy - 0.5) * 0.2 * uRosetteDistortion;
  // 毛羽立ちは縁だけに効かせ、輪の切れ目は毛のない位置で決める
  vec2 smoothPosition = q;
  q += fur.offset * 0.4 * density;

  ivec2 base = ivec2(floor(q));
  vec2 nearest = vec2(0.0);
  vec3 cellRandom = vec3(0.0);
  float nearestDistance = 1e3;
  vec3 random;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 point = rosettePoint(base + ivec2(x, y), random);
      float d = distance(q, point);
      if (d < nearestDistance) {
        nearestDistance = d;
        nearest = point;
        cellRandom = random;
      }
    }
  }
  const float roundness = 0.075;
  float edgeSum = 0.0;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 point = rosettePoint(base + ivec2(x, y), random);
      vec2 between = point - nearest;
      float gap = length(between);
      if (gap < 1e-4) continue;
      float d = dot(0.5 * (point + nearest) - q, between / gap);
      edgeSum += exp(-d / roundness);
    }
  }
  float edge = -roundness * log(max(edgeSum, 1e-30));

  // 小さく塗りつぶした斑点を混ぜる
  float isSolid = step(cellRandom.z, 0.16);
  float margin = mix(0.2, 0.015, uRosetteSize) + (cellRandom.x - 0.5) * 0.07;
  margin += isSolid * 0.13;
  float inside = edge - margin;

  // 中心から見た向きで輪の太さを変え、2〜4か所に切れ目を入れる
  vec2 fromCenter = smoothPosition - nearest;
  float angle = atan(fromCenter.y, fromCenter.x) / TAU;
  float radius = length(fromCenter);
  vec3 shapeRandom = hash3(ivec2(cellRandom.xy * 65536.0), 321);
  float swell = sin((angle * 2.0 + shapeRandom.x) * TAU) * 0.5
    + sin((angle * 3.0 + shapeRandom.y) * TAU) * 0.5;
  float thickness = mix(0.07, 0.27, uRosetteThickness) * (1.0 + swell * 0.35);
  float gapCount = 2.0 + floor(shapeRandom.z * 3.0);
  float cut = 1.0;
  for (int index = 0; index < 4; index++) {
    if (float(index) >= gapCount) break;
    vec3 gapRandom = hash3(ivec2(cellRandom.xy * 65536.0), 322 + index);
    float gapAngle = (float(index) + gapRandom.x * 0.6 + shapeRandom.x) / gapCount;
    float angleDistance = abs(fract(angle - gapAngle + 0.5) - 0.5) * TAU;
    float halfWidth = mix(-0.12, 0.17, uRosetteGap) * mix(0.5, 1.5, gapRandom.y);
    // 開きが小さい切れ目は、細いひびにせず閉じる
    if (halfWidth < 0.025) continue;
    cut = min(cut, min(angleDistance, 1.57) * radius - halfWidth);
  }
  float band = min(inside, thickness - inside);
  // 切れ端の角を丸める
  float blend = clamp(0.5 + 0.5 * (cut - band) / 0.07, 0.0, 1.0);
  float ring = mix(cut, band, blend) - 0.07 * blend * (1.0 - blend);
  float shape = mix(ring, inside, isSolid);
  float mask = smoothstep(-0.015, 0.025, shape);

  float tone = fractalNoise(p * 1.6, 331).x - 0.5;
  vec3 coat = uBackgroundColor * (1.0 + tone * uToneVariation * 0.7);
  float centerMask = smoothstep(0.0, 0.1, inside - 0.035) * (1.0 - isSolid);
  coat = mix(coat, uAccentColor * (1.0 + tone * uToneVariation * 0.4), centerMask * 0.85);
  vec3 spotColor = uPatternColor * (1.0 + tone * uToneVariation * 0.5);

  debugDistance = edge * 0.17;
  return applyFur(mix(coat, spotColor, mask), fur);
}
#endif
