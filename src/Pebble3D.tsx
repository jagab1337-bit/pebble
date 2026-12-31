import React, { useEffect, useRef } from 'react';

export type PebbleState =
  | 'idle'
  | 'thinking'
  | 'editing'
  | 'approval'
  | 'coffee'
  | 'tea'
  | 'snack'
  | 'sleeping';

export type PebbleGem = 'moonstone' | 'emerald' | 'rose' | 'aquamarine' | 'amethyst' | 'opal';
export type PebbleEmote = 'float' | 'jump' | 'stretch' | 'run' | 'morph';

export interface Pebble3DProps {
  state?: PebbleState;
  gem?: PebbleGem;
  /** Enable periodic autonomous emotes (auto-paused when sleeping, coffee, tea, or snack) */
  autonomousEmotes?: boolean;
  width?: number;
  height?: number;
  showThoughtEmoji?: boolean;
  onClick?: () => void;
  className?: string;
}

const GEMS: Record<
  PebbleGem,
  {
    body: [number, number, number];
    glow: [number, number, number];
    caustic: [number, number, number];
    eye: [number, number, number];
    clarity: number;
    opalFire: number;
  }
> = {
  moonstone:  { body: [0.58, 0.63, 0.70], glow: [0.46, 0.68, 0.96], caustic: [0.92, 0.84, 0.72], eye: [0.02, 0.02, 0.03], clarity: 0.34, opalFire: 0.0 },
  emerald:    { body: [0.14, 0.44, 0.27], glow: [0.28, 0.76, 0.46], caustic: [0.26, 0.74, 0.44], eye: [0.02, 0.03, 0.02], clarity: 0.42, opalFire: 0.0 },
  rose:       { body: [0.68, 0.33, 0.31], glow: [0.95, 0.58, 0.54], caustic: [0.92, 0.56, 0.52], eye: [0.03, 0.02, 0.02], clarity: 0.38, opalFire: 0.0 },
  aquamarine: { body: [0.12, 0.42, 0.54], glow: [0.34, 0.78, 0.90], caustic: [0.30, 0.76, 0.88], eye: [0.02, 0.03, 0.04], clarity: 0.68, opalFire: 0.0 },
  amethyst:   { body: [0.30, 0.11, 0.42], glow: [0.66, 0.30, 0.88], caustic: [0.64, 0.28, 0.86], eye: [0.02, 0.01, 0.03], clarity: 0.64, opalFire: 0.0 },
  opal:       { body: [0.05, 0.06, 0.09], glow: [0.22, 0.38, 0.82], caustic: [0.58, 0.44, 0.26], eye: [0.92, 0.87, 0.76], clarity: 0.56, opalFire: 1.0 },
};

const STATES: Record<
  PebbleState,
  {
    emoji: string;
    squash: number;
    tilt: number;
    prop: number;
    eyeMode: number;
    wobble: number;
    speed: number;
    allowEmotes: boolean;
  }
> = {
  idle:     { emoji: '',   squash: 1.00, tilt:  0.00, prop: 0, eyeMode: 0, wobble: 0.012, speed: 1.3,  allowEmotes: true  },
  thinking: { emoji: '💭', squash: 1.04, tilt: -0.14, prop: 0, eyeMode: 0, wobble: 0.020, speed: 2.0,  allowEmotes: true  },
  editing:  { emoji: '💻', squash: 0.97, tilt:  0.02, prop: 1, eyeMode: 0, wobble: 0.015, speed: 3.0,  allowEmotes: true  },
  approval: { emoji: '✋', squash: 1.15, tilt:  0.00, prop: 0, eyeMode: 0, wobble: 0.010, speed: 1.8,  allowEmotes: true  },
  coffee:   { emoji: '',   squash: 1.02, tilt:  0.05, prop: 2, eyeMode: 1, wobble: 0.012, speed: 1.4,  allowEmotes: false },
  tea:      { emoji: '',   squash: 1.02, tilt: -0.05, prop: 3, eyeMode: 1, wobble: 0.012, speed: 1.4,  allowEmotes: false },
  snack:    { emoji: '',   squash: 0.99, tilt:  0.00, prop: 4, eyeMode: 1, wobble: 0.022, speed: 5.0,  allowEmotes: false },
  sleeping: { emoji: '',   squash: 0.78, tilt:  0.00, prop: 5, eyeMode: 2, wobble: 0.014, speed: 0.85, allowEmotes: false },
};

const EMOTE_LIST: PebbleEmote[] = ['float', 'jump', 'stretch', 'run', 'morph'];
const EMOTE_DUR: Record<PebbleEmote, number> = { float: 3.0, jump: 1.45, stretch: 2.3, run: 2.4, morph: 2.8 };

const VS = `#version 300 es
  in vec2 aPos;
  void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FS = `#version 300 es
  precision highp float;
  out vec4 fragColor;
  uniform vec2 uRes;
  uniform float uTime;
  uniform vec3 uBodyColor;
  uniform vec3 uGlowColor;
  uniform vec3 uCausticColor;
  uniform vec3 uEyeColor;
  uniform float uClarity;
  uniform float uOpalFire;
  uniform float uSquash;
  uniform float uTilt;
  uniform float uLiftY;
  uniform float uRunAmt;
  uniform float uMorphAmt;
  uniform float uEyeMode;
  uniform float uPropMode;
  uniform float uSnackProgress;
  uniform float uBlink;
  uniform float uWobble;
  uniform float uSpeed;

  vec3 acesToneMap(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1) * 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { v += a * noise3(p); p = p * 2.05 + vec3(1.7, 3.2, 2.4); a *= 0.5; }
    return v;
  }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  float sdEllipsoid(vec3 p, vec3 r) {
    float k0 = length(p / r), k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / k1;
  }
  float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }
  float sdCylinder(vec3 p, float h, float r) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
  }
  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xy) - t.x, p.z);
    return length(q) - t.y;
  }
  float sdArc3D(vec3 p, float radius, float halfAngle, float thick) {
    vec2 sc = vec2(sin(halfAngle), cos(halfAngle));
    vec2 q2 = vec2(abs(p.x), p.y);
    float d2 = (sc.y * q2.x > sc.x * q2.y) ? length(q2 - sc * radius) : abs(length(q2) - radius);
    return length(vec2(d2, p.z)) - thick;
  }
  vec2 opU(vec2 a, vec2 b) { return (a.x < b.x) ? a : b; }
  vec3 toBodySpace(vec3 p) {
    float runBounce = abs(sin(uTime * 15.0)) * 0.065 * uRunAmt;
    float runSway = sin(uTime * 15.0) * 0.09 * uRunAmt;
    vec3 q = p - vec3(0.0, -0.58 + uLiftY + runBounce, 0.0);
    float sy = uSquash + sin(uTime * uSpeed) * uWobble;
    q.y /= sy;
    q.xz /= (1.0 / pow(max(sy, 0.55), 0.34));
    q.yz = rot(0.14 * uRunAmt) * q.yz;
    q.xy = rot(uTilt + runSway + sin(uTime * uSpeed * 0.7) * uWobble * 1.3) * q.xy;
    return q;
  }

  float mapGemBody(vec3 p) {
    vec3 q = toBodySpace(p);
    float baseLobe  = sdEllipsoid(q - vec3(0.0, 0.36, 0.0), vec3(0.68, 0.42, 0.62));
    float cheekL    = sdEllipsoid(q - vec3(-0.30, 0.28, 0.12), vec3(0.38, 0.28, 0.38));
    float cheekR    = sdEllipsoid(q - vec3( 0.30, 0.28, 0.12), vec3(0.38, 0.28, 0.38));
    float crownLobe = sdEllipsoid(q - vec3(0.0, 0.67, -0.02), vec3(0.54, 0.45, 0.52));
    float gem = smin(smin(smin(baseLobe, crownLobe, 0.34), cheekL, 0.26), cheekR, 0.26);

    if (uMorphAmt > 0.005) {
      float earL = sdEllipsoid(q - vec3(-0.34, 0.92, -0.02), vec3(0.22, 0.28, 0.22));
      float earR = sdEllipsoid(q - vec3( 0.34, 0.92, -0.02), vec3(0.22, 0.28, 0.22));
      gem = mix(gem, smin(smin(gem, earL, 0.20), earR, 0.20) + sin(q.y * 5.0 - uTime * 5.0) * 0.032, uMorphAmt);
    }
    gem = -smin(-gem, (q.y - 0.03), mix(0.15, 0.45, clamp(uLiftY * 3.0, 0.0, 1.0)));

    if (uRunAmt > 0.02) {
      float sL = sin(uTime * 15.0), sR = -sL;
      float fL = sdEllipsoid(q - vec3(-0.24, 0.04 + max(0.0, sL) * 0.12, sL * 0.16), vec3(0.11, 0.08, 0.14));
      float fR = sdEllipsoid(q - vec3( 0.24, 0.04 + max(0.0, sR) * 0.12, sR * 0.16), vec3(0.11, 0.08, 0.14));
      gem = smin(gem, mix(gem, min(fL, fR), uRunAmt), 0.08);
    }
    if (uPropMode > 0.5 && uPropMode < 1.5) {
      float sp = 11.0 + uRunAmt * 8.0;
      gem = smin(gem, sdEllipsoid(q - vec3(-0.20, 0.24 + max(0.0, sin(uTime * sp)) * 0.045, 0.64), vec3(0.105, 0.078, 0.12)), 0.09);
      gem = smin(gem, sdEllipsoid(q - vec3( 0.20, 0.24 + max(0.0, sin(uTime * sp + 3.14159)) * 0.045, 0.64), vec3(0.105, 0.078, 0.12)), 0.09);
    } else if (uPropMode >= 1.5 && uPropMode < 3.5) {
      float lift = (0.5 + 0.5 * sin(uTime * 1.9)) * 0.075;
      gem = smin(gem, sdEllipsoid(q - vec3(-0.21, 0.30 + lift, 0.66), vec3(0.105, 0.082, 0.105)), 0.08);
      gem = smin(gem, sdEllipsoid(q - vec3( 0.21, 0.30 + lift, 0.66), vec3(0.105, 0.082, 0.105)), 0.08);
    } else if (uPropMode >= 3.5 && uPropMode < 4.5) {
      float munch = sin(uTime * 8.5) * 0.028;
      gem = smin(gem, sdEllipsoid(q - vec3(-0.17, 0.34 + munch, 0.66), vec3(0.105, 0.082, 0.105)), 0.08);
      gem = smin(gem, sdEllipsoid(q - vec3( 0.17, 0.34 + munch, 0.66), vec3(0.105, 0.082, 0.105)), 0.08);
    } else if (uPropMode >= 4.5) {
      gem = smin(gem, sdEllipsoid(q - vec3(-0.22, 0.11, 0.62), vec3(0.105, 0.068, 0.115)), 0.09);
      gem = smin(gem, sdEllipsoid(q - vec3( 0.22, 0.11, 0.62), vec3(0.105, 0.068, 0.115)), 0.09);
    }
    vec3 ep = vec3(abs(q.x), q.y, q.z);
    float eyeMask = smoothstep(0.16, 0.40, length(ep - vec3(0.235, 0.56, 0.558)));
    gem += (noise3(q * 2.1 + vec3(1.1, 0.4, 2.0)) - 0.5) * 0.010 * eyeMask;
    return gem;
  }

  vec2 mapScene(vec3 p) {
    vec3 q = toBodySpace(p);
    float gem = mapGemBody(p);
    vec3 ep = vec3(abs(q.x), q.y, q.z);
    vec3 eyeCenter = vec3(0.235, 0.56, 0.558);
    float em = uEyeMode;
    if (em < 0.5 && (uLiftY > 0.14 || uMorphAmt > 0.45)) em = 1.0;
    if (em < 0.5) gem = -smin(-gem, sdEllipsoid(ep - (eyeCenter + vec3(0.0, 0.0, 0.02)), vec3(0.094, 0.110, 0.060)), 0.020);

    vec2 res = vec2(gem, 1.0);
    float eyeDist;
    if (em > 1.5) {
      vec3 sp = ep - vec3(0.235, 0.555, 0.585); sp.y = -sp.y;
      eyeDist = sdArc3D(sp, 0.092, 1.15, 0.025);
    } else if (em > 0.5) {
      eyeDist = sdArc3D(ep - vec3(0.235, 0.505, 0.585), 0.092, 1.15, 0.025);
    } else {
      eyeDist = sdEllipsoid(ep - eyeCenter, vec3(0.076, 0.095 * uBlink, 0.070));
    }
    res = opU(res, vec2(eyeDist, 2.0));

    if (uPropMode >= 3.5 && uPropMode < 4.5) {
      res = opU(res, vec2(sdEllipsoid(q - vec3(0.0, 0.46, 0.605), vec3(0.044, 0.032 * (0.55 + 0.45 * sin(uTime * 11.0)), 0.025)), 2.0));
    }

    vec3 pw = p - vec3(0.0, -0.58 + uLiftY * 0.45, 0.0);
    if (uPropMode > 0.5 && uPropMode < 1.5) {
      vec3 lp = pw - vec3(0.0, 0.05, 0.84);
      vec3 lidP = lp - vec3(0.0, 0.14, 0.17); lidP.yz = rot(-0.30) * lidP.yz;
      res = opU(res, vec2(min(sdRoundBox(lp, vec3(0.32, 0.022, 0.19), 0.018), sdRoundBox(lidP, vec3(0.32, 0.15, 0.015), 0.018)), 3.0));
      res = opU(res, vec2(sdEllipsoid(lidP - vec3(0.0, 0.0, 0.019), vec3(0.045, 0.036, 0.010)), 4.0));
    } else if (uPropMode >= 1.5 && uPropMode < 3.5) {
      float sip = 0.5 + 0.5 * sin(uTime * 1.9);
      vec3 mp = pw - vec3(0.0, 0.29 + sip * 0.075, 0.76); mp.yz = rot(sip * 0.22) * mp.yz;
      float mug = smin(max(sdCylinder(mp, 0.135, 0.138) - 0.018, -sdCylinder(mp - vec3(0.0, 0.06, 0.0), 0.125, 0.106)),
                       sdTorus(mp - vec3(0.148, 0.0, 0.0), vec2(0.068, 0.022)), 0.02);
      res = opU(res, vec2(mug, 5.0));
      res = opU(res, vec2(sdCylinder(mp - vec3(0.0, 0.08, 0.0), 0.02, 0.108), 6.0));
    } else if (uPropMode >= 3.5 && uPropMode < 4.5) {
      float sc = mix(1.0, 0.44, uSnackProgress);
      vec3 cp = (pw - vec3(0.0, 0.35 + sin(uTime * 8.5) * 0.028, 0.76)) / sc; cp.yz = rot(0.32) * cp.yz;
      float cookie = sdEllipsoid(cp, vec3(0.168, 0.158, 0.052)) * sc;
      if (uSnackProgress > 0.25) cookie = max(cookie, -(length(cp - vec3(0.10, 0.10, 0.0)) - 0.105) * sc);
      float chips = min(min(length(cp - vec3(-0.055, 0.04, 0.046)) - 0.025, length(cp - vec3(0.05, -0.05, 0.046)) - 0.023),
                        min(length(cp - vec3(-0.02, -0.07, 0.044)) - 0.021, length(cp - vec3(0.04, 0.06, 0.044)) - 0.021)) * sc;
      res = opU(res, vec2(cookie, 7.0));
      res = opU(res, vec2(chips, 8.0));
    }
    return res;
  }

  vec3 calcNormal(vec3 p) {
    const float h = 0.0018; const vec2 k = vec2(1.0, -1.0);
    return normalize(k.xyy * mapScene(p + k.xyy * h).x + k.yyx * mapScene(p + k.yyx * h).x + k.yxy * mapScene(p + k.yxy * h).x + k.xxx * mapScene(p + k.xxx * h).x);
  }
  float calcAO(vec3 pos, vec3 nor) {
    float occ = 0.0, sca = 1.0;
    for (int i = 0; i < 4; i++) { float h = 0.025 + 0.08 * float(i) / 3.0; occ += (h - mapScene(pos + h * nor).x) * sca; sca *= 0.85; }
    return clamp(1.0 - 1.8 * occ, 0.38, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec3 ro = vec3(0.0, 0.30, 3.72), ta = vec3(0.0, 0.04, 0.08);
    vec3 ww = normalize(ta - ro), uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0))), vv = cross(uu, ww);
    vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.80 * ww);

    float t = 0.0, mat = 0.0;
    for (int i = 0; i < 76; i++) {
      vec2 res = mapScene(ro + rd * t);
      if (res.x < 0.0015) { mat = res.y; break; }
      if (t > 6.8) break;
      t += res.x * 0.88;
    }

    if (mat < 0.5) {
      float planeT = (-0.58 - ro.y) / rd.y;
      if (planeT > 0.0 && rd.y < -0.001) {
        vec3 gp = ro + rd * planeT;
        bool hasFrontProp = (uPropMode > 0.5 && uPropMode < 4.5);
        float ls = 1.0 - clamp(uLiftY * 0.72, 0.0, 0.45);
        float d = length((gp.xz - vec2(0.0, hasFrontProp ? 0.18 : 0.02)) * vec2(0.95, 1.15));
        float rBase = ((hasFrontProp ? 1.04 : 0.86) * ls) / pow(max(uSquash, 0.60), 0.34);
        float darkA = smoothstep(rBase * 1.12, 0.18, d) * 0.48 * ls;
        float glowA = smoothstep(rBase * 1.28, 0.16, d) * 0.28 * ls;
        fragColor = vec4(uCausticColor * glowA * 0.85, clamp(max(darkA, glowA), 0.0, 0.65));
      } else {
        fragColor = vec4(0.0);
      }
      return;
    }

    vec3 p = ro + rd * t, n = calcNormal(p), V = -rd;
    float ao = calcAO(p, n), ndotv = clamp(dot(n, V), 0.0, 1.0);
    vec3 keyDir = normalize(vec3(-0.52, 0.84, 0.72)), fillDir = normalize(vec3(0.76, 0.28, 0.50)), rimDir = normalize(vec3(0.0, 0.60, -0.82));
    vec3 hKey = normalize(keyDir + V), hFill = normalize(fillDir + V);

    if (mat < 1.5) {
      vec3 qb = toBodySpace(p);
      vec3 refr = refract(rd, n, 1.0 / 1.50);
      float thickness = clamp((max(-mapGemBody(p + refr * 0.24), 0.0) + max(-mapGemBody(p + refr * 0.56), 0.0) + max(-mapGemBody(p + refr * 0.90), 0.0)) * 1.35, 0.0, 1.0);
      vec3 pIn1 = qb + refr * 0.26, pIn2 = qb + refr * 0.54;
      float vein1 = fbm(pIn1 * 3.6 + vec3(0.4, -0.2, 0.7)), vein2 = fbm(pIn2 * 6.2 - vec3(1.1, 0.8, 0.3));
      float crystalVeins = smoothstep(0.28, 0.80, vein1 * 0.65 + vein2 * 0.35);
      float fresnel = pow(1.0 - ndotv, 3.1);

      vec3 transmitted = mix(uBodyColor * (0.42 + 0.52 * crystalVeins), vec3(0.08, 0.09, 0.11) * exp(-thickness * (1.25 - uBodyColor) * 2.2) + uBodyColor * 0.45, uClarity * 0.52);
      float coreProx = exp(-length(qb - vec3(0.0, 0.40, 0.05)) * 2.5);
      float lowerCaustic = smoothstep(0.42, 0.02, qb.y) * (0.35 + 0.65 * (1.0 - ndotv));
      vec3 innerGlow = uGlowColor * (coreProx * 0.36 + lowerCaustic * 0.44) * (0.95 + 0.05 * sin(uTime * 1.8));
      innerGlow += mix(uGlowColor, vec3(1.0), 0.30) * pow(clamp(1.0 - abs(vein1 - 0.52) * 3.6, 0.0, 1.0), 2.4) * uClarity * 0.22;

      if (uOpalFire > 0.05) {
        vec3 fire = pow(smoothstep(0.54, 0.80, noise3(pIn1 * 7.2 + vec3(0.0, uTime * 0.12, 0.0))), 2.1) * vec3(0.12, 0.34, 1.00) * 1.15
                  + pow(smoothstep(0.56, 0.82, noise3(pIn2 * 9.0 + vec3(4.2, -uTime * 0.10, 1.7))), 2.3) * vec3(0.08, 0.82, 0.90) * 0.80
                  + pow(smoothstep(0.54, 0.79, noise3(pIn1 * 6.4 + vec3(-2.1, 1.4, 3.8))), 2.0) * vec3(0.56, 0.20, 0.94) * 0.80
                  + pow(smoothstep(0.62, 0.86, noise3(pIn2 * 8.4 + vec3(2.8, 3.1, -1.9))), 2.5) * vec3(0.95, 0.58, 0.18) * 0.65;
        innerGlow = innerGlow * 0.22 + (fire + vec3(0.70, 0.44, 0.18) * smoothstep(0.26, 0.02, qb.y) * 0.38) * uOpalFire * (0.62 + 0.55 * fresnel);
      }

      float keyDiff = clamp((dot(n, keyDir) + 0.25) / 1.25, 0.0, 1.0);
      float fillDiff = clamp((dot(n, fillDir) + 0.20) / 1.20, 0.0, 1.0);
      vec3 col = transmitted * (0.42 + 0.62 * keyDiff + 0.18 * fillDiff + 0.14 * (0.5 + 0.5 * n.y)) + innerGlow;
      col += mix(uGlowColor, vec3(0.95, 0.98, 1.0), 0.42) * fresnel * (0.46 + 0.28 * max(dot(n, rimDir) + 0.40, 0.0));
      col += vec3(1.0, 0.99, 0.98) * (pow(max(dot(n, hKey), 0.0), 42.0) * 0.42 + pow(max(dot(n, hKey), 0.0), 190.0) * 1.15 + smoothstep(0.58, 0.94, n.y) * smoothstep(0.18, 0.72, -n.x + 0.22) * 0.18);
      col += mix(uGlowColor, vec3(1.0), 0.55) * pow(max(dot(n, hFill), 0.0), 34.0) * 0.22;

      col = pow(acesToneMap(col * mix(0.74, 1.0, ao)), vec3(1.0 / 2.2));
      float gemAlpha = clamp(mix(0.98, 0.88, uClarity * (1.0 - thickness) * (1.0 - fresnel)), 0.84, 1.0);
      fragColor = vec4(col * gemAlpha, gemAlpha);
      return;
    }

    float keyDiff = clamp((dot(n, keyDir) + 0.30) / 1.30, 0.0, 1.0);
    float fillDiff = clamp((dot(n, fillDir) + 0.22) / 1.22, 0.0, 1.0);
    vec3 albedo = uEyeColor;
    if (mat > 2.5 && mat < 3.5) albedo = vec3(0.22, 0.24, 0.27);
    else if (mat > 3.5 && mat < 4.5) albedo = vec3(0.56, 0.59, 0.64);
    else if (mat > 4.5 && mat < 5.5) albedo = vec3(0.86, 0.83, 0.78);
    else if (mat > 5.5 && mat < 6.5) albedo = (uPropMode > 2.5) ? vec3(0.32, 0.52, 0.25) : vec3(0.18, 0.11, 0.07);
    else if (mat > 6.5 && mat < 7.5) albedo = vec3(0.76, 0.54, 0.34);
    else if (mat > 7.5) albedo = vec3(0.14, 0.09, 0.06);

    vec3 col = albedo * (vec3(0.97, 0.95, 0.92) * keyDiff * 0.78 + vec3(0.76, 0.80, 0.86) * fillDiff * 0.22 + vec3(0.30, 0.32, 0.36) * (0.5 + 0.5 * n.y) * 0.28);
    if (mat > 1.5 && mat < 2.5) col += vec3(1.0) * pow(max(dot(n, hKey), 0.0), 96.0) * 0.92 + uGlowColor * pow(1.0 - ndotv, 3.0) * 0.14;
    else if (mat > 5.5 && mat < 6.5) col += vec3(pow(max(dot(n, hKey), 0.0), 32.0) * 0.16);
    else col += vec3(pow(max(dot(n, hKey), 0.0), 10.0) * 0.04);

    fragColor = vec4(pow(acesToneMap(col * ao), vec3(1.0 / 2.2)), 1.0);
  }
`;

export const Pebble3D: React.FC<Pebble3DProps> = ({
  state = 'idle',
  gem = 'aquamarine',
  autonomousEmotes = true,
  width = 244,
  height = 196,
  showThoughtEmoji = true,
  onClick,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetRef = useRef({ state, gem, autonomousEmotes, snackStart: 0 });
  const prevStateRef = useRef<PebbleState>(state);

  useEffect(() => {
    if (prevStateRef.current !== state && state === 'snack') {
      targetRef.current.snackStart = performance.now();
    }
    prevStateRef.current = state;
    targetRef.current.state = state;
    targetRef.current.gem = gem;
    targetRef.current.autonomousEmotes = autonomousEmotes;
  }, [state, gem, autonomousEmotes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return;

    const compile = (type: number, src: string): WebGLShader | null => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    const buf = gl.createBuffer();
    if (!buf) {
      gl.deleteProgram(prog);
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    if (loc < 0) {
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      return;
    }
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = {
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      body: gl.getUniformLocation(prog, 'uBodyColor'),
      glow: gl.getUniformLocation(prog, 'uGlowColor'),
      caustic: gl.getUniformLocation(prog, 'uCausticColor'),
      eye: gl.getUniformLocation(prog, 'uEyeColor'),
      clarity: gl.getUniformLocation(prog, 'uClarity'),
      opalFire: gl.getUniformLocation(prog, 'uOpalFire'),
      squash: gl.getUniformLocation(prog, 'uSquash'),
      tilt: gl.getUniformLocation(prog, 'uTilt'),
      liftY: gl.getUniformLocation(prog, 'uLiftY'),
      runAmt: gl.getUniformLocation(prog, 'uRunAmt'),
      morphAmt: gl.getUniformLocation(prog, 'uMorphAmt'),
      eyeMode: gl.getUniformLocation(prog, 'uEyeMode'),
      propMode: gl.getUniformLocation(prog, 'uPropMode'),
      snackProg: gl.getUniformLocation(prog, 'uSnackProgress'),
      blink: gl.getUniformLocation(prog, 'uBlink'),
      wobble: gl.getUniformLocation(prog, 'uWobble'),
      speed: gl.getUniformLocation(prog, 'uSpeed'),
    };

    const g0 = GEMS[targetRef.current.gem] ?? GEMS.aquamarine;
    const s0 = STATES[targetRef.current.state] ?? STATES.idle;
    const cur = {
      body: [...g0.body],
      glow: [...g0.glow],
      caustic: [...g0.caustic],
      eye: [...g0.eye],
      clarity: g0.clarity,
      opalFire: g0.opalFire,
      liftY: 0,
      runAmt: 0,
      morphAmt: 0,
      ...s0,
    };

    const start = performance.now();
    if (targetRef.current.state === 'snack' && targetRef.current.snackStart === 0) {
      targetRef.current.snackStart = start;
    }
    let lastNow = start;
    let nextBlink = start + 2800;
    let activeEmote: PebbleEmote | null = null;
    let emoteStart = 0;
    let nextAutoEmote = start + 4500;
    let rafId = 0;
    let contextLost = false;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const damp = (alpha: number, dt: number) => 1 - Math.pow(1 - alpha, Math.min(dt, 0.1) * 60);

    const tick = (now: number) => {
      const dt = Math.max(0.001, (now - lastNow) / 1000);
      lastNow = now;

      if (contextLost || gl.isContextLost()) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const t = (now - start) / 1000;
      const st = STATES[targetRef.current.state] ?? STATES.idle;
      const th = GEMS[targetRef.current.gem] ?? GEMS.aquamarine;

      if (!st.allowEmotes) activeEmote = null;
      else if (targetRef.current.autonomousEmotes && !activeEmote && now >= nextAutoEmote) {
        activeEmote = EMOTE_LIST[Math.floor(Math.random() * EMOTE_LIST.length)];
        emoteStart = now;
        nextAutoEmote = now + EMOTE_DUR[activeEmote] * 1000 + 4500 + Math.random() * 4000;
      }

      let emoteSquash = 0, emoteTilt = 0, tgtLiftY = 0, tgtRun = 0, tgtMorph = 0;
      if (activeEmote && st.allowEmotes) {
        const p = Math.max(0, (now - emoteStart) / (EMOTE_DUR[activeEmote] * 1000));
        if (p >= 1.0) activeEmote = null;
        else if (activeEmote === 'float') {
          const env = Math.sin(p * Math.PI);
          tgtLiftY = env * (0.34 + Math.sin(p * Math.PI * 3.0) * 0.05);
          emoteTilt = Math.sin(p * Math.PI * 2.0) * 0.10 * env;
          emoteSquash = 0.06 * env;
        } else if (activeEmote === 'jump') {
          if (p < 0.18) emoteSquash = -0.18 * Math.sin((p / 0.18) * Math.PI);
          else if (p < 0.78) {
            const jp = (p - 0.18) / 0.60;
            tgtLiftY = Math.sin(jp * Math.PI) * 0.44;
            emoteSquash = 0.16 * Math.sin(jp * Math.PI);
          } else emoteSquash = -0.15 * Math.sin(((p - 0.78) / 0.22) * Math.PI);
        } else if (activeEmote === 'stretch') {
          emoteSquash = 0.30 * Math.pow(Math.max(0, Math.sin(p * Math.PI)), 0.75);
          emoteTilt = Math.sin(p * Math.PI * 2.0) * 0.08;
        } else if (activeEmote === 'run') {
          tgtRun = Math.sin(p * Math.PI);
        } else if (activeEmote === 'morph') {
          tgtMorph = Math.sin(p * Math.PI);
          emoteTilt = Math.sin(p * Math.PI * 2.0) * 0.12;
        }
      }

      const dColor = damp(0.1, dt);
      const dSquash = damp(0.14, dt);
      const dTilt = damp(0.12, dt);
      const dLift = damp(0.18, dt);
      const dRun = damp(0.16, dt);
      const dBase = damp(0.085, dt);

      for (let i = 0; i < 3; i++) {
        cur.body[i]    += (th.body[i]    - cur.body[i])    * dColor;
        cur.glow[i]    += (th.glow[i]    - cur.glow[i])    * dColor;
        cur.caustic[i] += (th.caustic[i] - cur.caustic[i]) * dColor;
        cur.eye[i]     += (th.eye[i]     - cur.eye[i])     * dColor;
      }
      cur.clarity  += (th.clarity  - cur.clarity)  * dColor;
      cur.opalFire += (th.opalFire - cur.opalFire) * dColor;
      cur.squash   += (st.squash + emoteSquash - cur.squash) * dSquash;
      cur.tilt     += (st.tilt + emoteTilt - cur.tilt) * dTilt;
      cur.liftY    += (tgtLiftY - cur.liftY) * dLift;
      cur.runAmt   += (tgtRun - cur.runAmt) * dRun;
      cur.morphAmt += (tgtMorph - cur.morphAmt) * dTilt;
      cur.wobble   += (st.wobble - cur.wobble) * dBase;
      cur.speed    += (st.speed - cur.speed) * dBase;

      const snackProg =
        targetRef.current.state === 'snack'
          ? Math.min(1.0, (now - targetRef.current.snackStart) / 5500)
          : 0.0;

      let blink = 1.0;
      if (st.eyeMode === 0) {
        const d = now - nextBlink;
        if (d >= 0 && d < 150) blink = Math.max(0.08, Math.abs(Math.cos((d / 150) * Math.PI)));
        else if (d >= 150) nextBlink = now + 2600 + Math.random() * 3400;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, t);
      gl.uniform3fv(u.body, cur.body);
      gl.uniform3fv(u.glow, cur.glow);
      gl.uniform3fv(u.caustic, cur.caustic);
      gl.uniform3fv(u.eye, cur.eye);
      gl.uniform1f(u.clarity, cur.clarity);
      gl.uniform1f(u.opalFire, cur.opalFire);
      gl.uniform1f(u.squash, cur.squash);
      gl.uniform1f(u.tilt, cur.tilt);
      gl.uniform1f(u.liftY, cur.liftY);
      gl.uniform1f(u.runAmt, cur.runAmt);
      gl.uniform1f(u.morphAmt, cur.morphAmt);
      gl.uniform1f(u.eyeMode, st.eyeMode);
      gl.uniform1f(u.propMode, st.prop);
      gl.uniform1f(u.snackProg, snackProg);
      gl.uniform1f(u.blink, blink);
      gl.uniform1f(u.wobble, cur.wobble);
      gl.uniform1f(u.speed, cur.speed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, []);

  const emoji = (STATES[state] ?? STATES.idle).emoji;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={className}
      style={{
        position: 'relative',
        width,
        height,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >
      {showThoughtEmoji && width >= 80 && emoji && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 4,
            left: state === 'thinking' ? '64%' : '50%',
            transform: 'translateX(-50%)',
            fontSize: 20,
            pointerEvents: 'none',
          }}
        >
          {emoji}
        </span>
      )}
      <canvas
        ref={canvasRef}
        aria-label={`Pebble 3D gemstone mascot (${gem}, ${state})`}
        width={width * 2}
        height={height * 2}
        style={{ width, height, display: 'block', background: 'transparent' }}
      />
    </div>
  );
};

export default Pebble3D;
