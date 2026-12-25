uniform sampler2D uReactionState;

struct ReactionSurface {
  // 1段目の材料の量の、模様の座標での傾き
  vec2 slope;
  // 同じく、傾きの変わり方 (x: 横、y: 斜め、z: 縦)
  vec3 curvature;
};

// 3次のB-スプラインの重み
vec4 splineWeights(float t) {
  float r = 1.0 - t;
  return vec4(
    r * r * r,
    3.0 * t * t * t - 6.0 * t * t + 4.0,
    3.0 * r * r * r - 6.0 * r * r + 4.0,
    t * t * t
  ) / 6.0;
}

// 上の重みを微分したもの
vec4 splineSlopes(float t) {
  float r = 1.0 - t;
  return vec4(
    -0.5 * r * r,
    1.5 * t * t - 2.0 * t,
    -1.5 * r * r + 2.0 * r,
    0.5 * t * t
  );
}

// さらに微分したもの
vec4 splineCurvatures(float t) {
  return vec4(1.0 - t, 3.0 * t - 2.0, 1.0 - 3.0 * t, t);
}

// 格子の端どうしをつないで、1マス読む
vec4 fetchReaction(ivec2 cell) {
  // 一辺が2の累乗なので、下の桁だけ残せば端で折り返す
  return texelFetch(uReactionState, cell & (int(uGridSize) - 1), 0);
}

// 横に並ぶ4マスを、重みを付けて足す
vec4 blendReactionRow(ivec2 cell, vec4 weight) {
  return fetchReaction(cell) * weight.x
    + fetchReaction(cell + ivec2(1, 0)) * weight.y
    + fetchReaction(cell + ivec2(2, 0)) * weight.z
    + fetchReaction(cell + ivec2(3, 0)) * weight.w;
}

// 反応拡散の格子を、なめらかに補間して読む
vec4 readReaction(vec2 p) {
  vec2 position = toReactionCell(p) - 0.5;
  ivec2 corner = ivec2(floor(position)) - 1;
  vec2 f = fract(position);
  vec4 weightX = splineWeights(f.x);
  vec4 weightY = splineWeights(f.y);
  return blendReactionRow(corner, weightX) * weightY.x
    + blendReactionRow(corner + ivec2(0, 1), weightX) * weightY.y
    + blendReactionRow(corner + ivec2(0, 2), weightX) * weightY.z
    + blendReactionRow(corner + ivec2(0, 3), weightX) * weightY.w;
}

// 横に並ぶ4マスの、1段目の材料の量
vec4 fetchLevelRow(ivec2 cell) {
  return vec4(
    fetchReaction(cell).x,
    fetchReaction(cell + ivec2(1, 0)).x,
    fetchReaction(cell + ivec2(2, 0)).x,
    fetchReaction(cell + ivec2(3, 0)).x
  );
}

// 1段目の材料の量を高さとみなし、傾きと曲がり具合も求める
ReactionSurface readReactionSurface(vec2 p) {
  vec2 position = toReactionCell(p) - 0.5;
  ivec2 corner = ivec2(floor(position)) - 1;
  vec2 f = fract(position);
  mat4 levels = mat4(
    fetchLevelRow(corner),
    fetchLevelRow(corner + ivec2(0, 1)),
    fetchLevelRow(corner + ivec2(0, 2)),
    fetchLevelRow(corner + ivec2(0, 3))
  );
  vec4 weightY = splineWeights(f.y);
  vec4 slopeY = splineSlopes(f.y);
  // 縦方向に補間した、4列分の値
  vec4 columns = levels * weightY;
  vec4 columnSlopes = levels * slopeY;
  vec4 columnCurves = levels * splineCurvatures(f.y);
  vec4 weightX = splineWeights(f.x);
  vec4 slopeX = splineSlopes(f.x);

  ReactionSurface surface;
  surface.slope = vec2(dot(columns, slopeX), dot(columnSlopes, weightX)) * uCellsPerUnit;
  surface.curvature = vec3(
    dot(columns, splineCurvatures(f.x)),
    dot(columnSlopes, slopeX),
    dot(columnCurves, weightX)
  ) * uCellsPerUnit * uCellsPerUnit;
  return surface;
}

// まだ反応が届いていない場所で0、届いた場所で1
float reactionReach(vec4 value) {
  return smoothstep(0.92, 0.72, value.x);
}
