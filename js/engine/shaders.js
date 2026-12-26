// Every shader in one place. The look: pixel-painted ground and walls, upright
// pixel sprites, one sun with shadows, 16 small lamps, haze, and a painted sky.
export const LAMPS = 16;

// far ground sinks away, so the horizon and the broken Crown stay in view
const BEND = `
uniform vec4 uBend;
vec3 bend(vec3 p) {
  float d = max(0.0, uBend.x - p.z - uBend.y);
  p.y -= d * d * uBend.z;
  return p;
}`;

const LIGHT = `
uniform highp sampler2DShadow uShadow;
uniform vec3 uSunDir, uSunCol, uAmb, uFogCol, uCam;
uniform vec2 uFog;
uniform vec4 uLP[${LAMPS}];
uniform vec4 uLC[${LAMPS}];
uniform int uLN;
uniform float uTime, uShadowOn, uShadowTexel;
float sunAt(vec4 lp) {
  vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
  if (uShadowOn < 0.5 || any(lessThan(c.xy, vec2(0.0))) || any(greaterThan(c, vec3(1.0)))) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++)
      s += texture(uShadow, vec3(c.xy + vec2(i, j) * uShadowTexel, c.z - 0.0016));
  return s / 9.0;
}
vec3 lamps(vec3 p, vec3 n, float sprite) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - p;
    float r = length(d) + 1e-4;
    float a = clamp(1.0 - r / uLP[i].w, 0.0, 1.0);
    a *= a;
    float nd = sprite > 0.5 ? 0.9 : max(dot(n, d / r), 0.0) * 0.7 + 0.3;
    acc += uLC[i].rgb * uLC[i].a * a * nd;
  }
  return acc;
}
// strong light piles up gently instead of burning out to white
vec3 knee(vec3 l) { return min(mix(l, 0.95 + (l - 0.95) * 0.34, step(0.95, l)), vec3(1.42)); }
vec3 haze(vec3 c, vec3 p) {
  float f = clamp((length(uCam - p) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  return mix(c, uFogCol, f * f * (3.0 - 2.0 * f) * 0.92);
}
float bayer2(vec2 q) { return q.x * 2.0 + 3.0 * q.y - 4.0 * q.x * q.y; }
float bayer4(vec2 p) {
  vec2 q = mod(p, 2.0), r = floor(mod(p, 4.0) / 2.0);
  return (bayer2(q) * 4.0 + bayer2(r) + 0.5) / 16.0;
}
// things standing between the camera and you turn see-through
uniform vec4 uOcc, uOccW;
uniform float uOccY;
bool hides(vec3 p, float lift) {
  if (uOcc.w < 0.5 || p.y < uOccY + lift || dot(p.xz - uOccW.xy, uOccW.zw) < 0.35) return false;
  vec2 d = (gl_FragCoord.xy - uOcc.xy) / uOcc.w;
  d.y *= 0.8;
  float k = length(d);
  return k < 1.0 && bayer4(floor(gl_FragCoord.xy)) < 0.88 * (1.0 - smoothstep(0.45, 1.0, k));
}`;

export const WORLD_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUV;
layout(location=3) in vec3 aInfo; // tile, shade, kind
uniform mat4 uVP, uLightVP;
${BEND}
out vec3 vPos, vN;
out vec2 vUV;
flat out float vTile, vKind;
out float vAO;
out vec4 vLight;
void main() {
  vPos = aPos;
  vN = aNorm;
  vUV = aUV;
  vTile = aInfo.x;
  vAO = aInfo.y;
  vKind = aInfo.z;
  vLight = uLightVP * vec4(aPos + aNorm * 0.05, 1.0);
  gl_Position = uVP * vec4(bend(aPos), 1.0);
}`;

export const WORLD_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex, uMap, uNoise;
uniform vec4 uMapO;
uniform float uCliff, uRoof, uRoofFade;
${LIGHT}
in vec3 vPos, vN;
in vec2 vUV;
flat in float vTile, vKind;
in float vAO;
in vec4 vLight;
out vec4 o;
vec4 tileAt(float id, vec2 uv) {
  vec2 cell = vec2(mod(id, 16.0), floor(id / 16.0)) * 64.0 + 8.0;
  return texture(uTex, (cell + floor(fract(uv) * 48.0) + 0.5) / 1024.0);
}
// what the ground is made of here: tile number, and how ragged its edge may be
vec2 surf(vec2 p) {
  vec4 t = texelFetch(uMap, ivec2(clamp(floor(p - uMapO.xy), vec2(0.0), uMapO.zw - 1.0)), 0);
  return vec2(floor(t.r * 255.0 + 0.5), t.g);
}
vec4 ground(vec3 n) {
  vec2 q = (floor(vPos.xz * 24.0) + 0.5) / 24.0;
  vec4 a = texture(uNoise, q * 0.0085), b = texture(uNoise, q * 0.047);
  vec2 j = ((a.rg - 0.5) * 3.0 + (b.rg - 0.5) * 1.3) * surf(q).y;
  float id = surf(q + j).x;
  float north = surf(q + j - vec2(0.0, 0.1)).x, south = surf(q + j + vec2(0.0, 0.1)).x;
  float k = 0.84 + 0.32 * texture(uNoise, q * 0.0024).b;
  if (north > id) k *= 0.7;
  else if (south < id) k *= 1.14;
  vec4 t = tileAt(id, q * 0.5);
  if (n.y < 0.8 + (b.b - 0.5) * 0.14) {
    float side = abs(n.x) > abs(n.z) ? vPos.z : vPos.x;
    vec2 uv = (floor(vec2(side, vPos.y) * 24.0) + 0.5) / 24.0;
    t = tileAt(uCliff, vec2(uv.x, -uv.y) * 0.5);
    k = 0.88 + 0.24 * a.b;
  }
  return vec4(t.rgb * k, t.a);
}
vec3 water(float sh) {
  vec2 q = (floor(vPos.xz * 24.0) + 0.5) / 24.0;
  float t = uTime;
  float slow = texture(uNoise, vec2(q.x * 0.006 + t * 0.0012, q.y * 0.03 - t * 0.002)).r;
  float a = texture(uNoise, vec2(q.x * 0.02 - t * 0.002, q.y * 0.21 + t * 0.006)).g;
  float b = texture(uNoise, vec2(q.x * 0.031 + t * 0.003, q.y * 0.34 - t * 0.004)).b;
  float band = a * 0.6 + b * 0.4 + (slow - 0.5) * 0.35;
  vec3 c = mix(vec3(0.17, 0.19, 0.44), vec3(0.31, 0.34, 0.68), smoothstep(0.3, 0.62, band));
  c = mix(c, vec3(0.8, 0.47, 0.6), smoothstep(0.62, 0.7, band) * 0.75);
  c = mix(c, vec3(1.0, 0.82, 0.62), smoothstep(0.72, 0.77, band) * 0.85);
  // paler where it's shallow, with a thin line of foam at the very edge
  c = mix(vec3(0.38, 0.35, 0.66), c, smoothstep(0.0, 0.26, vAO));
  float lap = vAO + (a - 0.5) * 0.05 + 0.012 * sin(t * 1.4 + q.x * 1.7);
  c = mix(vec3(0.74, 0.62, 0.78), c, smoothstep(0.012, 0.03, lap));
  return c * knee(uAmb * 0.8 + uSunCol * (0.4 + 0.35 * sh)) + lamps(vPos, vec3(0.0, 1.0, 0.0), 0.0) * 0.35 * c;
}
void main() {
  vec3 n = normalize(vN);
  float sh = sunAt(vLight);
  if (vKind > 1.5 && vKind < 2.5) {
    // a ragged shoreline instead of a ruled one
    vec2 e = (floor(vPos.xz * 24.0) + 0.5) / 24.0;
    if (vAO < 0.14 * texture(uNoise, e * 0.03).g - 0.025) discard;
    o = vec4(haze(water(sh), vPos), 1.0);
    return;
  }
  bool built = vKind < 0.5 || vKind > 9.5;
  if (built && hides(vPos, 0.4)) discard;
  if (vKind > 9.5 && abs(vKind - uRoof) < 0.5 && bayer4(floor(gl_FragCoord.xy)) < uRoofFade) discard;
  vec4 t = built ? tileAt(vTile, vUV) : ground(n);
  float ndl = max(dot(n, -uSunDir), 0.0);
  vec3 light = uAmb * vAO + uSunCol * ndl * sh * mix(0.6, 1.0, vAO);
  light += lamps(vPos, n, 0.0) * mix(0.7, 1.0, vAO);
  float shine = clamp((1.0 - t.a) * 2.0, 0.0, 1.0);
  vec3 c = mix(t.rgb * knee(light), t.rgb * 1.35, shine);
  o = vec4(haze(c, vPos), 1.0);
}`;

export const SPRITE_VS = `#version 300 es
layout(location=0) in vec3 aBase;
layout(location=1) in vec2 aOff;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aCol;
layout(location=4) in vec4 aPar; // flash, flat, shine, bits (1 no shadow, 2 second sheet)
uniform mat4 uVP, uLightVP;
uniform vec3 uUp, uRight;
uniform float uShadowPass, uLift;
${BEND}
out vec3 vPos;
out vec2 vUV;
out vec4 vCol, vLight;
out vec2 vPar;
flat out float vSheet;
void main() {
  bool lies = aPar.y > 0.5;
  vec3 up = lies ? vec3(0.0, 0.0, -1.0) : uUp;
  vec3 side = lies ? vec3(1.0, 0.0, 0.0) : uRight;
  vec3 turn = side * aOff.x + up * aOff.y;
  vec3 p = aBase + turn;
  if (lies) p.y += 0.03;
  vPos = p;
  vUV = aUV;
  vCol = aCol;
  vPar = aPar.xz;
  vSheet = aPar.w > 1.5 ? 1.0 : 0.0;
  bool noShadow = mod(aPar.w, 2.0) > 0.5;
  vLight = uLightVP * vec4(p + vec3(0.0, 0.0, 0.1), 1.0);
  if (uShadowPass > 0.5) {
    gl_Position = lies || noShadow ? vec4(2.0, 2.0, 2.0, 1.0) : uVP * vec4(p, 1.0);
    return;
  }
  vec3 b = bend(aBase);
  gl_Position = uVP * vec4(b + turn + (lies ? vec3(0.0, 0.03, 0.0) : vec3(0.0)), 1.0);
  // sprites lean back to face you, but are sorted as if they stood up straight,
  // so they never sink into the wall behind them or slice into each other
  // whatever hangs below their feet comes forward, so the ground never cuts it off
  if (!lies) {
    float low = max(0.0, -aOff.y);
    vec4 a = uVP * vec4(b + vec3(aOff.x, max(0.0, aOff.y) * uLift, 0.12 + low * 1.6), 1.0);
    if (a.w > 0.01) gl_Position.z = clamp(a.z / a.w, -1.0, 1.0) * gl_Position.w;
  }
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex, uTex2;
uniform int uMode; // 0 solid, 1 see-through, 2 light
uniform float uShadowPass;
${LIGHT}
in vec3 vPos;
in vec2 vUV;
in vec4 vCol, vLight;
in vec2 vPar;
flat in float vSheet;
out vec4 o;
void main() {
  vec4 t = vSheet > 0.5 ? texture(uTex2, vUV) : texture(uTex, vUV);
  float a = t.a * vCol.a;
  if (uShadowPass > 0.5) {
    if (a < 0.5) discard;
    o = vec4(1.0);
    return;
  }
  if (uMode == 0 && t.a < 0.4) discard;
  if (uMode == 0 && vCol.a < 0.99 && bayer4(floor(gl_FragCoord.xy)) > vCol.a) discard;
  if (hides(vPos, -1.0) && uMode == 0) discard;
  // a flash of 2 or more paints the whole shape in one color: used for outlines
  if (vPar.x > 1.5) {
    o = vec4(vCol.rgb, 1.0);
    return;
  }
  vec3 c = t.rgb * vCol.rgb;
  if (uMode != 2) {
    float face = max(dot(normalize(vec3(0.0, 0.6, 1.0)), -uSunDir), 0.0) * 0.5 + 0.5;
    vec3 light = uAmb * 1.05 + uSunCol * face * sunAt(vLight) * 0.66 + lamps(vPos, vec3(0.0), 1.0) * 0.85;
    c = mix(c * knee(light), c * 1.12, clamp(vPar.y, 0.0, 1.0));
  }
  c = mix(c, vec3(1.0, 0.97, 0.92), clamp(vPar.x, 0.0, 1.0) * 0.85);
  if (uMode == 2) {
    o = vec4(c * a, 1.0);
    return;
  }
  o = vec4(haze(c, vPos), uMode == 1 ? a : 1.0);
}`;

export const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=3) in vec3 aInfo;
uniform mat4 uVP;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  if (aInfo.z > 1.5 && aInfo.z < 2.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const DEPTH_FS = `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(1.0); }`;

export const FULL_VS = `#version 300 es
out vec2 v;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
export const DOWN_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 v;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, v + uTexel * vec2(-0.5, -0.5)).rgb + texture(uSrc, v + uTexel * vec2(0.5, -0.5)).rgb;
  c += texture(uSrc, v + uTexel * vec2(-0.5, 0.5)).rgb + texture(uSrc, v + uTexel * vec2(0.5, 0.5)).rgb;
  o = vec4(c * 0.25, 1.0);
}`;
export const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uDir;
in vec2 v;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, v).rgb * 0.227;
  c += (texture(uSrc, v + uDir * 1.38).rgb + texture(uSrc, v - uDir * 1.38).rgb) * 0.316;
  c += (texture(uSrc, v + uDir * 3.23).rgb + texture(uSrc, v - uDir * 3.23).rgb) * 0.07;
  o = vec4(c, 1.0);
}`;
export const BRIGHT_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
in vec2 v;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, v).rgb;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(0.74, 1.0, l), 1.0);
}`;

export const FINAL_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene, uBlur, uBloom, uDepth, uSky;
uniform vec2 uNF;
uniform float uFocus, uDof, uBloomK, uFade, uTime, uSat, uAim, uHurt;
uniform vec4 uFlash, uSkyR;
uniform vec3 uTint, uSkyTint, uVoid, uMist;
in vec2 v;
out vec4 o;
float lin(float d) {
  float z = d * 2.0 - 1.0;
  return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x));
}
void main() {
  float raw = texture(uDepth, v).r;
  vec3 c = texture(uScene, v).rgb;
  if (raw > 0.99999) {
    if (uSkyR.w > 0.0) {
      vec2 s = vec2(uSkyR.x + (v.x - 0.5) * uSkyR.y, 0.735 - (v.y - uSkyR.z) * uSkyR.w);
      // above the painting it carries on, folded over, and thins out into plain air
      c = texture(uSky, vec2(s.x, clamp(abs(s.y), 0.004, 0.996))).rgb;
      vec3 up = (texture(uSky, vec2(0.12, 0.05)).rgb + texture(uSky, vec2(0.4, 0.1)).rgb + texture(uSky, vec2(0.66, 0.05)).rgb + texture(uSky, vec2(0.92, 0.1)).rgb) * 0.25;
      c = mix(c, up, smoothstep(0.02, -0.34, s.y)) * uSkyTint;
      c = mix(c, uMist, smoothstep(0.86, 0.98, s.y)); // below the painting there's only haze
      // stars come out as the sky darkens
      vec2 g = floor(s * vec2(420.0, 190.0));
      float star = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
      float dark = clamp(1.0 - dot(uSkyTint, vec3(0.45)), 0.0, 1.0);
      c += step(0.9965, star) * dark * (0.5 + 0.5 * sin(uTime * 2.0 + star * 900.0)) * vec3(0.8, 0.9, 1.0) * smoothstep(0.55, 0.2, s.y);
    } else c = uVoid;
  } else {
    float d = lin(raw);
    float soft = clamp((abs(d - uFocus) - 5.0) / (uFocus * 0.9), 0.0, 1.0);
    soft = clamp(max(soft, smoothstep(0.16, 0.0, v.y) * 0.8), 0.0, 1.0) * uDof;
    c = mix(c, texture(uBlur, v).rgb, soft);
  }
  c += texture(uBloom, v).rgb * uBloomK;
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(L), c, uSat * (1.0 - uAim * 0.62)) * uTint;
  c = mix(c, c * vec3(0.72, 1.04, 1.12), uAim);
  c = c * (1.0 + 0.14 * (c - 0.5));
  vec2 q = v - 0.5;
  float edge = dot(q, q);
  c *= 1.0 - edge * (0.62 + uAim * 0.7);
  c = mix(c, vec3(0.62, 0.05, 0.12), uHurt * smoothstep(0.14, 0.5, edge));
  float grain = fract(sin(dot(v * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  c += (grain - 0.5) * 0.014;
  c = mix(c, uFlash.rgb, uFlash.a);
  o = vec4(c * uFade, 1.0);
}`;
