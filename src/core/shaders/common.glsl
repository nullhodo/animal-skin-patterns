#version 300 es
precision highp float;
precision highp int;

uniform vec2 uResolution;
uniform float uTime;
uniform int uSeed;
uniform int uAnimal;
uniform int uDebug;
uniform vec3 uBackgroundColor;
uniform vec3 uPatternColor;
uniform vec3 uAccentColor;

uniform float uPatternScale;
uniform float uPatternAngle;
uniform float uToneVariation;
uniform float uStripeWidth;
uniform float uStripeCurve;
uniform float uStripeBranch;
uniform float uShadowStripe;
uniform float uBellyColumns;
uniform float uScaleFineness;
uniform float uScaleIrregularity;
uniform float uGrooveWidth;
uniform float uWrinkleStrength;
uniform float uRosetteSize;
uniform float uRosetteThickness;
uniform float uRosetteGap;
uniform float uRosetteDistortion;
uniform float uSpotSize;
uniform float uSpotDensity;
uniform float uBandStrength;
uniform float uTubercleSize;
uniform float uGranuleSize;
uniform float uFurLength;
uniform float uFurContrast;
uniform float uReliefStrength;
uniform float uGlossiness;
uniform float uLightAngle;
uniform float uGrainIntensity;

layout(location = 0) out vec4 outColor;

const float TAU = 6.28318530718;

// デバッグ表示で線を引く場所までの距離 (模様の座標)
float debugDistance = 1e3;

// 整数の格子点から、0〜1の乱数を3つ作る (PCG3D)
vec3 hash3(ivec2 cell, int salt) {
  uvec3 v = uvec3(uint(cell.x), uint(cell.y), uint(uSeed * 61 + salt));
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return vec3(v >> 8u) / 16777216.0;
}

// なめらかなノイズを3つ同時に返す (それぞれ0〜1)
vec3 noise3(vec2 p, int salt) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash3(cell, salt), hash3(cell + ivec2(1, 0), salt), w.x),
    mix(hash3(cell + ivec2(0, 1), salt), hash3(cell + ivec2(1, 1), salt), w.x),
    w.y
  );
}

// ノイズの値 (0〜1) と傾きを同時に返す (x: 値、yz: 傾き)
vec3 noiseWithSlope(vec2 p, int salt) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 dw = 30.0 * f * f * (f - 1.0) * (f - 1.0);
  float a = hash3(cell, salt).x;
  float b = hash3(cell + ivec2(1, 0), salt).x;
  float c = hash3(cell + ivec2(0, 1), salt).x;
  float d = hash3(cell + ivec2(1, 1), salt).x;
  float cross = a - b - c + d;
  return vec3(
    a + (b - a) * w.x + (c - a) * w.y + cross * w.x * w.y,
    dw * vec2(b - a + cross * w.y, c - a + cross * w.x)
  );
}

// 格子の向きが目立たないノイズ (およそ-0.7〜0.7)
float gradientNoise(vec2 p, int salt) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 corners;
  for (int index = 0; index < 4; index++) {
    ivec2 corner = ivec2(index & 1, index >> 1);
    vec2 direction = hash3(cell + corner, salt).xy * 2.0 - 1.0;
    corners[index] = dot(direction, f - vec2(corner)) * 1.4;
  }
  return mix(mix(corners.x, corners.y, w.x), mix(corners.z, corners.w, w.x), w.y);
}

// ノイズを4段重ねる (それぞれ0〜1)
vec3 fractalNoise(vec2 p, int salt) {
  vec3 total = vec3(0.0);
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    total += amplitude * noise3(p, salt + octave);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    amplitude *= 0.5;
  }
  return total / 0.9375;
}

// 格子点ごとに違う向きへ、ゆっくり揺らす量
vec2 sway(vec3 random, float amount) {
  float phase = random.z * TAU;
  return amount * vec2(sin(uTime + phase), cos(uTime * 0.83 + phase * 1.7));
}

struct Fur {
  vec2 offset;
  float shade;
};

// 毛並み。毛に沿ったずれと、1本ごとの明暗を返す
Fur computeFur(vec2 screen) {
  vec2 warped = screen + (noise3(screen * 1.7, 901).xy - 0.5) * 0.14;
  // 毛は右下へ流れる
  vec2 along = normalize(vec2(0.35, -1.0));
  vec2 across = vec2(-along.y, along.x);
  vec2 q = vec2(dot(warped, across), dot(warped, along));
  float fine = noise3(vec2(q.x * 330.0, q.y * 15.0), 911).x;
  float middle = noise3(vec2(q.x * 150.0, q.y * 9.0), 921).x;
  float clump = noise3(vec2(q.x * 48.0, q.y * 7.0), 931).x;
  Fur fur;
  float strand = fine * 0.45 + middle * 0.35 + clump * 0.2 - 0.5;
  fur.offset = along * strand * uFurLength * 0.14;
  fur.shade = (fine * 0.5 + middle * 0.3 + clump * 0.2 - 0.5) * 2.0;
  return fur;
}

// 毛並みの明暗を色に重ねる
vec3 applyFur(vec3 color, Fur fur) {
  float amount = fur.shade * uFurContrast;
  color *= 1.0 + amount * 0.55;
  // 暗い毛にも、わずかに光る筋を入れる
  return color + max(amount, 0.0) * 0.07;
}

// 傾きから、光の当たり方を計算する
vec3 applyLight(vec3 color, vec2 slope, vec2 screen, float gloss) {
  float angle = radians(uLightAngle);
  vec3 lightPosition = vec3(vec2(cos(angle), sin(angle)) * 0.95, 0.9);
  vec3 toLight = normalize(lightPosition - vec3(screen * 0.55, 0.0));
  vec3 normal = normalize(vec3(-slope * uReliefStrength * 1.7, 1.0));
  float diffuse = max(dot(normal, toLight), 0.0) / 0.72;
  vec3 halfway = normalize(toLight + vec3(0.0, 0.0, 1.0));
  float facing = max(dot(normal, halfway), 0.0);
  float sharp = pow(facing, 90.0) * 0.55;
  float broad = pow(facing, 14.0) * 0.16;
  color *= 0.22 + 0.82 * diffuse;
  return color + (sharp + broad) * gloss * uGlossiness * (0.35 + color);
}
