// 反応拡散 (Gray-Scottモデル) を1ステップ進める
// xy: 1段目の材料と色素、zw: 2段目 (ヒョウの輪) の材料と色素
uniform sampler2D uState;
uniform sampler2D uGuide;
uniform vec2 uFeedKill;
uniform int uIsRingStage;
uniform int uIsRingStart;

vec4 readState(ivec2 cell, ivec2 offset) {
  int size = int(uGridSize);
  return texelFetch(uState, (cell + offset + size) % size, 0);
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 guide = texelFetch(uGuide, cell, 0);
  vec4 here = readState(cell, ivec2(0));
  vec4 west = readState(cell, ivec2(-1, 0));
  vec4 east = readState(cell, ivec2(1, 0));
  vec4 south = readState(cell, ivec2(0, -1));
  vec4 north = readState(cell, ivec2(0, 1));
  vec4 southWest = readState(cell, ivec2(-1, -1));
  vec4 southEast = readState(cell, ivec2(1, -1));
  vec4 northWest = readState(cell, ivec2(-1, 1));
  vec4 northEast = readState(cell, ivec2(1, 1));

  vec4 spread = 0.2 * (west + east + south + north)
    + 0.05 * (southWest + southEast + northWest + northEast) - here;
  // 色素だけを、縞に沿う向きへ広がりやすくする
  float directional = guide.x * (east.y + west.y - north.y - south.y)
    + guide.y * 0.5 * (northEast.y + southWest.y - northWest.y - southEast.y);

  float reaction = here.x * here.y * here.y;
  float kill = uFeedKill.y + guide.w;
  vec4 next = here;
  next.x += guide.z * spread.x - reaction + uFeedKill.x * (1.0 - here.x);
  next.y += guide.z * 0.5 * (spread.y - 0.3 * directional) + reaction
    - (uFeedKill.x + kill) * here.y;

  if (uIsRingStage == 1) {
    // 1段目でできた領域の縁だけで、2段目の色素が生き残る
    float center = mix(0.14, 0.24, uRosetteSize);
    float ring = smoothstep(0.06, 0.03, abs(here.y - center));
    float ringKill = mix(0.0585, 0.0655, uRosetteGap);
    if (uIsRingStart == 1) {
      float seeded = step(hash3(cell / 2, 506).x, 0.2) * ring;
      next.zw = vec2(1.0 - seeded * 0.5, seeded * 0.6);
    } else {
      float ringReaction = here.z * here.w * here.w;
      float feed = 0.037;
      next.z += 0.2 * spread.z - ringReaction + feed * (1.0 - here.z);
      next.w += 0.1 * spread.w + ringReaction
        - (feed + mix(0.085, ringKill, ring)) * here.w;
    }
  }
  outColor = next;
}
