void main() {
  // 短辺を1とし、画面の中央を原点にする。解像度が変わっても同じ絵になる
  float shortSide = min(uResolution.x, uResolution.y);
  vec2 screen = (gl_FragCoord.xy - 0.5 * uResolution) / shortSide;
  float angle = radians(uPatternAngle);
  float c = cos(angle);
  float s = sin(angle);
  vec2 p = mat2(c, -s, s, c) * screen / uPatternScale;

  vec3 color;
  if (uAnimal == 0) color = shadeZebra(p, screen);
  else if (uAnimal == 1) color = shadeCrocodile(p, screen);
  else if (uAnimal == 2) color = shadeLeopard(p, screen);
  else color = shadeGecko(p, screen);

  ivec2 grainCell = ivec2(floor(screen * 1080.0));
  color += (hash3(grainCell, 991).x - 0.5) * uGrainIntensity * 0.4;

  if (uDebug == 1) {
    // 白い線に黒い縁を付ける
    float lineDistance = debugDistance * uPatternScale * 1080.0;
    color = mix(vec3(0.0), color, smoothstep(2.6, 3.4, lineDistance));
    color = mix(vec3(1.0), color, smoothstep(0.9, 1.6, lineDistance));
  }
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
