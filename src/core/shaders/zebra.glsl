// 縞の進み具合と、その傾き (x: 値、yz: 傾き)。隣の縞との間隔が1になる
vec3 stripeFlow(vec2 q) {
  vec3 large = noiseWithSlope(q * 0.13 + 3.7, 101);
  vec3 small = noiseWithSlope(q * 0.34 + 1.3, 102);
  float flow = q.x + uStripeCurve * ((large.x - 0.5) * 6.5 + (small.x - 0.5) * 1.6);
  vec2 slope = vec2(1.0, 0.0) + uStripeCurve * (large.yz * 6.5 * 0.13 + small.yz * 1.6 * 0.34);
  return vec3(flow, slope);
}

#ifndef IS_REACTION
// 向きと位相の違う短い波を重ね、二股に分かれる縞を作る (phasor noise)
float phasorStripe(vec2 q) {
  const float cellSize = 1.7;
  vec2 g = q / cellSize;
  ivec2 base = ivec2(floor(g));
  vec2 wave = vec2(0.0);
  float totalWeight = 0.0;

  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec3 random = hash3(cell, 111);
      vec2 center = vec2(cell) + random.xy;
      vec2 d = g - center;
      float squared = dot(d, d);
      if (squared > 2.4) continue;
      float weight = exp(-squared * 1.9) * smoothstep(2.4, 1.3, squared);

      vec2 origin = center * cellSize;
      vec3 flow = stripeFlow(origin);
      vec2 gradient = flow.yz;
      // 間隔をそろえようとする力が、縞の分かれ目を生む
      vec2 direction = mix(gradient, normalize(gradient + 1e-4), 0.65);
      float shift = (random.z - 0.5) * uStripeBranch * 1.5;
      shift += 0.09 * sin(uTime + random.x * TAU);
      float phase = TAU * (dot(direction, q - origin) + flow.x + shift);
      wave += weight * vec2(cos(phase), sin(phase));
      totalWeight += weight;
    }
  }
  return wave.x / (length(wave) + 0.1 * totalWeight);
}
#endif

// シマウマ。縞の真ん中で1、縞と縞の真ん中で-1になる値から色を決める
vec3 shadeZebra(vec2 p, vec2 screen) {
  Fur fur = computeFur(screen);
  vec2 furred = p + fur.offset * 0.5;
  vec2 q = furred * 7.0;
  float stripe;
  float reach = 1.0;
#ifdef IS_REACTION
  vec4 state = readReaction(furred);
  stripe = clamp((state.y - 0.19) / 0.15, -1.0, 1.0);
  reach = reactionReach(state);
#else
  stripe = phasorStripe(q);
#endif
  // 太さを場所ごとに変え、先細りの縞にする
  float widthNoise = noise3(q * vec2(0.45, 0.22) + 9.1, 121).x - 0.5;
  float threshold = cos(3.14159265 * clamp(uStripeWidth + widthNoise * 0.3, 0.05, 0.95));
  float mask = smoothstep(-0.07, 0.07, stripe - threshold);

  float tone = fractalNoise(p * 1.8, 131).x - 0.5;
  vec3 coat = uBackgroundColor * (1.0 + tone * uToneVariation * 0.45);
  // 黒い縞の真ん中どうしの間に、薄い縞を通す
  float shadow = smoothstep(-0.55, -0.86, stripe);
  shadow *= smoothstep(0.3, 0.6, noise3(q * vec2(0.5, 0.2), 141).x);
  coat = mix(coat, uAccentColor, shadow * uShadowStripe * reach);
  // 縞の根元に近い毛は、少し色が移る
  coat = mix(coat, uAccentColor, smoothstep(-0.5, 0.1, stripe - threshold) * 0.22);

  vec3 stripeColor = uPatternColor * (1.0 + tone * uToneVariation * 0.7);
  debugDistance = abs(stripe - threshold) * 0.035;
  return applyFur(mix(coat, stripeColor, mask), fur);
}
