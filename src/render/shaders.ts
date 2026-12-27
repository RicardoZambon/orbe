/** Light, haze and sky are the same functions in every shader, so that far land melts into the sky behind it. */
export const COMMON = /* glsl */`
uniform float uTime, uCurve, uNight, uWater, uRain;
uniform vec3 uSun, uLight, uSunCol, uZenith, uHorizon, uGlow, uSky, uGround;
uniform vec2 uHaze;
vec3 skyColor(vec3 d) {
  float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0), low = exp(-h * 5.5);
  vec3 c = mix(uZenith, uHorizon, low);
  c += uGlow * (pow(s, 5.0) * 0.35 * (0.35 + low) + pow(s, 48.0) * 0.5);
  return d.y < 0.0 ? mix(c, c * 0.8, min(1.0, -d.y * 2.0)) : c;
}
vec3 finish(vec3 c) {
  c = max(c, 0.0); float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, c * ((1.0 + l * 0.22) / (1.0 + l)), 0.6); c = 1.0 - exp(-c * 1.6); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 haze(vec3 c, vec3 rel) {
  float d = length(rel); vec3 dir = rel / max(d, 0.001);
  if (uWater > 0.5) return mix(uHorizon * vec3(0.05, 0.3, 0.38), c * vec3(0.45, 0.82, 0.9), exp(-d * 0.045));
  float k = 1.0 - exp(-pow(d * uHaze.x, 1.35));
  k = max(k, smoothstep(uHaze.y * 0.72, uHaze.y, d));
  return mix(c, skyColor(vec3(dir.x, max(dir.y, 0.0) + 0.015, dir.z)), k);
}
`
const NORMALS = `const vec3 N[15] = vec3[15](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,.707,.707),vec3(-.707,.707,0),vec3(0,.707,-.707),vec3(.707,.707,0),vec3(0,1,0),vec3(0,-.707,.707),vec3(-.707,-.707,0),vec3(0,-.707,-.707),vec3(.707,-.707,0));`
export const BLOCK_VERT = /* glsl */`
in vec4 aPos; in vec4 aInfo;
uniform mat4 uShadowMat; uniform vec3 uEye;
out vec3 vRel, vLocal, vShadow; flat out vec3 vNormal; flat out float vLayer, vSide, vKind; out vec2 vLight; out float vDeep; flat out vec3 vCell;
${COMMON}
${NORMALS}
void main() {
  vec3 p = aPos.xyz / 16.0; int side = int(aInfo.x + 0.5); vKind = aInfo.w; vSide = aInfo.x; vNormal = N[side]; vLayer = aPos.w; vLocal = p; vLight = aInfo.yz / 255.0; vDeep = aInfo.y / 40.0; vCell = modelMatrix[3].xyz;
  vec3 rel = (modelMatrix[3].xyz - uEye) + p;
  if (vKind > 1.5 && vKind < 2.5) { vec3 w = modelMatrix[3].xyz + p; rel.x += sin(uTime * 1.7 + w.x * 0.7 + w.z * 0.4) * 0.09; rel.z += cos(uTime * 1.3 + w.z * 0.8) * 0.07; }
  float d2 = dot(rel.xz, rel.xz);
  vShadow = (uShadowMat * vec4(rel + vNormal * 0.07, 1.0)).xyz * 0.5 + 0.5;
  vRel = rel; rel.y -= d2 * uCurve;
  gl_Position = projectionMatrix * (viewMatrix * vec4(rel, 0.0) + vec4(0.0, 0.0, 0.0, 1.0));
}`
const LIGHTING = /* glsl */`
uniform sampler2DShadow tShadow; uniform float uShadowSize; uniform int uLamps; uniform vec4 uLamp[16];
float shadowAt(vec3 n) {
  float edge = max(abs(vShadow.x - 0.5), abs(vShadow.y - 0.5)); if (edge > 0.5 || vShadow.z > 1.0) return 1.0;
  float s = 0.0, t = 1.0 / uShadowSize;
  s += texture(tShadow, vShadow + vec3(-0.5 * t, -1.1 * t, 0)); s += texture(tShadow, vShadow + vec3(1.1 * t, -0.5 * t, 0));
  s += texture(tShadow, vShadow + vec3(0.5 * t, 1.1 * t, 0)); s += texture(tShadow, vShadow + vec3(-1.1 * t, 0.5 * t, 0));
  return mix(s * 0.25, 1.0, smoothstep(0.42, 0.5, edge));
}
vec3 light(vec3 n, float ao, float sky, float shadow) {
  float up = n.y * 0.5 + 0.5, sun = max(dot(n, uLight), 0.0);
  vec3 l = uSunCol * sun * shadow;
  l += mix(uGround, uSky, up) * ao * mix(0.16, 1.0, sky * sky) * (0.86 + 0.14 * abs(n.x));
  for (int i = 0; i < uLamps; i++) { vec3 d = uLamp[i].xyz - vRel; float r = dot(d, d); if (r < 256.0) { float f = 1.0 - r / 256.0; l += vec3(1.0, 0.62, 0.28) * f * f * uLamp[i].w * (0.45 + 0.55 * max(dot(n, d / sqrt(r + 0.01)), 0.0)) * (3.2 / (1.0 + r * 0.09)) * ao; } }
  return l;
}
vec2 uvOf() {
  if (vSide > 9.5 && vSide < 10.5) return vec2(fract(vLocal.x), 1.0 - fract(vLocal.y - 0.0005));
  if (vSide < 1.5) return vec2(vLocal.z, -vLocal.y);
  if (vSide > 3.5 && vSide < 5.5) return vec2(vLocal.x, -vLocal.y);
  return vLocal.xz;
}
/** Highlights of the lamps, for water and glass. */
vec3 shine(vec3 r, float sharp) { vec3 c = vec3(0.0); for (int i = 0; i < uLamps; i++) { vec3 d = uLamp[i].xyz - vRel; float q = dot(d, d); c += vec3(1.0, 0.62, 0.28) * pow(max(dot(r, d / sqrt(q + 0.01)), 0.0), sharp) * uLamp[i].w / (1.0 + q * 0.01); } return c; }
float h21(vec3 p) { p = fract(p * vec3(0.1031, 0.1137, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
`
export const BLOCK_FRAG = /* glsl */`
precision highp float; precision highp sampler2DArray;
in vec3 vRel, vLocal, vShadow; flat in vec3 vNormal; flat in float vLayer, vSide, vKind; in vec2 vLight; in float vDeep; flat in vec3 vCell;
uniform sampler2DArray tBlocks; out vec4 color; uniform sampler2D tSeason; uniform vec2 uYear; uniform float uReact[96];
#ifdef FAR
uniform sampler2D tMask; uniform vec2 uCentre; uniform float uLevel;
float maskAt(vec2 w) { return texture(tMask, (floor(w) + 0.5) / 64.0).r; }
// Far land reaches a little under the near land, so that no gap can show.
bool covered(vec2 w) { vec2 off = abs(w - uCentre); const float e = 0.008; return max(off.x, off.y) < 31.0 && min(min(maskAt(w + vec2(e, e)), maskAt(w - vec2(e, e))), min(maskAt(w + vec2(e, -e)), maskAt(w + vec2(-e, e)))) > uLevel; }
#endif
${COMMON}
${LIGHTING}
/** Colour of the season. uYear is the winter and the autumn of the northern half, or 9 when seasons are off. */
vec3 season(vec3 a, vec3 cell, float open) {
  int what = int(uReact[int(vLayer + 0.5) / 2] + 0.5); if (what == 0 || uYear.x > 2.0) return a;
  vec3 w = vCell + vLocal; vec4 s = texture(tSeason, w.xz / vec2(16384.0, 12032.0)); float side = s.a * 2.0 - 1.0, r = h21(cell) - 0.5, winter = uYear.x * side, fall = uYear.y * side, l = dot(a, vec3(0.3, 0.55, 0.15));
  if (what == 2 || what == 6 || what == 7) {
    vec3 green = what == 2 ? a : l * vec3(0.72, 1.02, 0.4); if (what == 7) a = mix(a, green, s.g); if (what == 6) a = mix(a, green, s.g * (1.0 - smoothstep(0.45, 0.8, -fall)));
    float big = h21(floor(w / 7.0) + 3.0); vec3 warm = mix(vec3(1.9, 0.85, 0.22), vec3(1.75, 1.35, 0.25), big) * (l * 0.95 + 0.03);
    a = mix(a, warm, s.g * smoothstep(0.5, 0.86, fall + r * 0.3)); a = mix(a, l * vec3(1.12, 0.95, 0.75) * 0.8, s.g * smoothstep(0.35, 0.75, winter + r * 0.2) * 0.85); a = mix(a, a * vec3(1.12, 1.16, 0.86), s.g * smoothstep(0.6, 0.95, -fall) * float(what == 2));
  } else if (what == 3 || what == 4) {
    float d = s.b * 2.0 - 1.0, dry = abs(d) * smoothstep(-0.1, 0.75, (d < 0.0 ? winter : -winter) + r * 0.15), wet = d < 0.0 ? -d * smoothstep(0.0, 0.8, -winter + r * 0.15) : 0.0;
    a = mix(a, l * vec3(1.42, 1.12, 0.62), dry * 0.75); a = mix(a, l * vec3(0.72, 1.16, 0.42), wet * 0.6); a = mix(a, l * vec3(1.2, 1.02, 0.7), s.g * smoothstep(0.1, 0.7, winter) * 0.55);
  }
  // Snow lies on what is open to the sky. Higher land has it longer.
  if (s.r > 0.03) {
    float k = s.r + clamp((w.y - 72.0) / 130.0, 0.0, 0.4), snow = smoothstep(0.0, 0.16, winter - (1.0 - k * 1.25) + r * 0.12) * open;
    if (what > 3 && what < 6 && snow > 0.55) discard;
    float top = vNormal.y > 0.3 ? 1.0 : vNormal.y > -0.1 && what > 1 && what < 8 ? smoothstep(0.7, 0.8, fract(w.y - 0.001) + r * 0.3) * 0.9 : 0.0; a = mix(a, vec3(0.8, 0.86, 0.93) * (0.86 + l * 0.35), snow * top * (what == 8 ? 0.35 + 0.5 * step(0.0, h21(cell * 1.7 + 5.0) - 0.45) : 1.0));
  }
  return a;
}
void main() {
#ifdef FAR
  if (covered((vCell.xz + vLocal.xz - vNormal.xz * 0.5) / 32.0)) discard;
#endif
  vec4 t = texture(tBlocks, vec3(uvOf(), vLayer));
  float dist = length(vRel);
  if (vSide > 9.5 && vSide < 10.5 && t.a < mix(0.5, 0.22, min(1.0, dist / 60.0))) discard;
  vec3 cell = mod(floor(vLocal - vNormal * 0.5) + vCell, 512.0);
  float tone = (h21(cell) - 0.5) * 0.075 + (h21(floor(cell / 5.0) + 7.0) - 0.5) * 0.05;
  vec3 a = season(t.rgb * (1.0 + tone), cell, smoothstep(0.8, 0.95, vLight.y));
  float ao = mix(0.38, 1.0, vLight.x * vLight.x);
#ifdef FAR
  float shadow = 1.0;
#else
  float shadow = shadowAt(vNormal);
#endif
  shadow *= smoothstep(0.35, 0.75, vLight.y + 0.12 * step(dist, 90.0));
  vec3 c = a * light(vNormal, ao, vLight.y, shadow);
  if (vSide > 9.5 && vSide < 10.5) c *= mix(0.72, 1.12, vLight.x);
  if (vKind > 0.5 && vKind < 1.5) c = a * mix(c / max(a, 0.01), vec3(2.5, 2.1, 1.5), (t.a > 0.9 ? 1.0 : 0.1) * mix(0.42, 1.0, uNight));
  color = vec4(finish(haze(c, vRel)), 1.0);
}`
export const WATER_FRAG = /* glsl */`
precision highp float; precision highp sampler2DArray;
in vec3 vRel, vLocal, vShadow; flat in vec3 vNormal; flat in float vLayer, vSide, vKind; in vec2 vLight; in float vDeep; flat in vec3 vCell;
uniform sampler2DArray tBlocks; out vec4 color;
#ifdef FAR
uniform sampler2D tMask; uniform vec2 uCentre; uniform float uLevel;
float maskAt(vec2 w) { return texture(tMask, (floor(w) + 0.5) / 64.0).r; }
// Far land reaches a little under the near land, so that no gap can show.
bool covered(vec2 w) { vec2 off = abs(w - uCentre); const float e = 0.008; return max(off.x, off.y) < 31.0 && min(min(maskAt(w + vec2(e, e)), maskAt(w - vec2(e, e))), min(maskAt(w + vec2(e, -e)), maskAt(w + vec2(-e, e)))) > uLevel; }
#endif
${COMMON}
${LIGHTING}
float wave(vec2 p) { return sin(p.x * 0.9 + uTime * 1.1) * 0.5 + sin(p.y * 1.3 - uTime * 0.9 + p.x * 0.4) * 0.35 + sin((p.x + p.y) * 2.3 + uTime * 1.9) * 0.2; }
void main() {
#ifdef FAR
  if (covered((vCell.xz + vLocal.xz) / 32.0)) discard;
#endif
  float dist = length(vRel); vec3 v = -vRel / dist;
  if (vKind > 3.5) {
    vec4 t = texture(tBlocks, vec3(uvOf(), vLayer)); vec3 c = t.rgb * light(vNormal, 1.0, vLight.y, shadowAt(vNormal));
    vec3 n = vNormal * sign(dot(vNormal, v)); float f = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
    c += skyColor(reflect(-v, n)) * f * vLight.y + shine(reflect(-v, n), 40.0);
    // At night a window with a lamp behind it glows.
    vec3 g = light(-n, 1.0, 0.0, 0.0) - uSky * 0.16; float glow = clamp(max(g.r - g.b, 0.0) * uNight, 0.0, 1.0); c += vec3(1.0, 0.66, 0.3) * glow * 0.9;
    color = vec4(finish(haze(c, vRel)), min(1.0, t.a + f + glow * 0.55)); return;
  }
  // Water: calm squares of colour with small moving waves, sky on flat angles, sun sparks.
  vec2 p = vLocal.xz + mod(vCell.xz, 512.0); vec3 n = vNormal; // Waves smaller than a pixel would make stripes, so they calm down there.
  vec2 w2 = fwidth(p); float calm = 1.0 - 0.97 * smoothstep(0.25, 1.3, max(w2.x, w2.y));
  if (n.y > 0.5) { float e = 0.35, h = wave(p); n = normalize(vec3((h - wave(p + vec2(e, 0))) * 0.11, 1.0, (h - wave(p + vec2(0, e))) * 0.11) * vec3(calm, 1.0, calm)); }
  float deep = clamp(vDeep / 6.0, 0.0, 1.0), sh = shadowAt(vNormal);
  vec3 shallow = vec3(0.13, 0.56, 0.55), body = mix(shallow, vec3(0.018, 0.13, 0.25), smoothstep(0.1, 0.95, deep));
  vec3 c = body * (uSky * 0.75 + uSunCol * (0.25 + 0.3 * sh) * max(uLight.y, 0.0));
  float f = 0.03 + 0.8 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec3 r = reflect(-v, n); r.y = abs(r.y);
  c = mix(c, skyColor(r), f);
  c += uSunCol * pow(max(dot(r, uLight), 0.0), 260.0) * 3.0 * sh;
  c += (light(vec3(0, 1, 0), 1.0, 0.0, 0.0) - uSky * 0.16) * body * 1.6 + shine(r, 90.0) * 1.4;
  // A thin bright line where the water is one block deep.
  float foam = vNormal.y > 0.5 && vDeep < 1.5 ? 0.12 * smoothstep(0.45, 0.9, wave(p * 1.6) * 0.5 + 0.5) : 0.0; c += foam * uSky;
  color = vec4(finish(haze(c, vRel)), uWater > 0.5 ? 0.55 : max(mix(0.62, 0.97, deep), f));
}`
export const DEPTH_VERT = /* glsl */`
in vec4 aPos; in vec4 aInfo; uniform mat4 uShadowMat; uniform vec3 uEye;
void main() { vec3 rel = (modelMatrix[3].xyz - uEye) + aPos.xyz / 16.0; gl_Position = uShadowMat * vec4(rel, 1.0); if (aInfo.x > 9.5 && aInfo.x < 10.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`
export const DEPTH_FRAG = `precision highp float; out vec4 c; void main() { c = vec4(1.0); }`
export const SKY_VERT = /* glsl */`
out vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p.xyww; }`
export const SKY_FRAG = /* glsl */`
precision highp float; in vec3 vDir; out vec4 color; uniform vec3 uMoon; uniform float uCover; uniform mat3 uStars;
${COMMON}
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 d = normalize(vDir), c = skyColor(d);
  if (uNight > 0.02) {
    vec3 s = uStars * d * 90.0, i = floor(s), f = fract(s) - 0.5; float h = h31(i);
    if (h > 0.985) { float r = length(f + (vec3(h31(i + 3.0), h31(i + 5.0), h31(i + 9.0)) - 0.5) * 0.5); c += vec3(0.85, 0.9, 1.0) * smoothstep(0.16, 0.02, r) * (h - 0.985) * 70.0 * uNight * smoothstep(0.0, 0.2, d.y) * (1.0 - uCover); }
  }
  float s = dot(d, uSun); c += uGlow * smoothstep(0.99925, 0.9995, s) * 9.0 * (1.0 - uCover * 0.9);
  float m = dot(d, uMoon); if (m > 0.999) { vec3 q = d - uMoon; float shade = 0.75 + 0.25 * h31(floor(q * 260.0) + 50.0); c = mix(c, vec3(0.95, 0.96, 0.9) * shade * mix(0.5, 1.0, uNight), smoothstep(0.99935, 0.9995, m) * (1.0 - uCover * 0.9)); }
  if (uWater > 0.5) c = uHorizon * vec3(0.05, 0.3, 0.38);
  color = vec4(finish(c), 1.0);
}`
export const CLOUD_VERT = /* glsl */`
in vec4 aCloud; in vec2 aCopy; uniform vec3 uShift; out vec3 vRel; flat out vec3 vN;
${COMMON}
${NORMALS}
void main() { vec3 rel = aCloud.xyz + uShift + vec3(aCopy.x, 0.0, aCopy.y) * 1792.0; vN = N[int(aCloud.w + 0.5)]; vRel = rel; rel.y -= dot(rel.xz, rel.xz) * uCurve; gl_Position = projectionMatrix * (viewMatrix * vec4(rel, 0.0) + vec4(0.0, 0.0, 0.0, 1.0)); }`
export const CLOUD_FRAG = /* glsl */`
precision highp float; in vec3 vRel; flat in vec3 vN; out vec4 color; uniform float uFade, uCover;
${COMMON}
void main() {
  float d = length(vRel.xz); vec3 c = (mix(uSky, uHorizon, 0.6) * (0.9 + vN.y * 0.12) + uSunCol * (max(dot(vN, uLight), 0.0) * 0.3 + 0.36)) * mix(1.0, 0.5, uCover);
  color = vec4(finish(haze(c, vRel * 0.6)), mix(0.82, 0.95, uCover) * (1.0 - smoothstep(uFade * 0.55, uFade, d)) * mix(1.0, 0.22, smoothstep(4.0, 60.0, -vRel.y)));
}` // Seen from above, clouds are thin, so that the land stays in sight.
export const GHOST_VERT = /* glsl */`
in vec4 aPos; in vec4 aInfo; uniform vec3 uEye; out vec3 vLocal; flat out vec3 vNormal; flat out float vLayer, vSide;
${NORMALS}
void main() { vec3 p = aPos.xyz / 16.0; vSide = aInfo.x; vNormal = N[int(aInfo.x + 0.5)]; vLayer = aPos.w; vLocal = p; vec3 rel = (modelMatrix[3].xyz - uEye) + p; gl_Position = projectionMatrix * (viewMatrix * vec4(rel, 0.0) + vec4(0.0, 0.0, 0.0, 1.0)); gl_Position.z -= 0.0004 * gl_Position.w; }`
export const GHOST_FRAG = /* glsl */`
precision highp float; precision highp sampler2DArray; in vec3 vLocal; flat in vec3 vNormal; flat in float vLayer, vSide; out vec4 color; uniform sampler2DArray tBlocks; uniform float uTime; uniform vec3 uTint; uniform float uAlpha;
void main() {
  vec2 uv = vSide < 1.5 ? vec2(vLocal.z, -vLocal.y) : vSide > 3.5 && vSide < 5.5 ? vec2(vLocal.x, -vLocal.y) : vLocal.xz; vec4 t = texture(tBlocks, vec3(uv, vLayer)); if (t.a < 0.1) discard;
  vec2 e = abs(fract(uv) - 0.5); float edge = smoothstep(0.44, 0.5, max(e.x, e.y));
  vec3 c = pow(t.rgb, vec3(1.0 / 2.2)) * (0.85 + 0.15 * vNormal.y); c = mix(c, uTint, 0.25 + edge * 0.6);
  color = vec4(c, uAlpha * (0.8 + 0.2 * sin(uTime * 3.0)) + edge * 0.4);
}`
