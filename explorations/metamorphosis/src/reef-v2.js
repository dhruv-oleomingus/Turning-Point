// The reef: a profusion of coral that grows up from the bottom of the frame as the column turns, covers
// it, and grows back down as you keep scrolling. Drawn in code, in the manner of a crayon illustration
// (art/CORAL_REF.png): blunt orange antler coral speckled white, red feather fronds, blue vase sponges with
// dark openings, clusters of yellow cups, pink petal coral, dotted domes, navy spikes and dark weed; each
// form lit from one side, with crayon strokes along it and the paper's tooth showing through.
//
// Each coral grows from its base to its tips (and withdraws tips first). Far layers grow behind the
// column (glimpsed between its arms) and fade into the water; near layers grow in front of it. All of it
// is one draw call: every vertex carries its coral's placement, timing and colours.
// (The first, labyrinth-patterned version is kept in reef-v1.js.)

import * as THREE from 'three';

export const REEF = {
  layers: [            // far → near. n: corals; height: × frame height; grow, retreat: when each starts (phase progress)
    { n: 18, height: [0.2, 0.38], behind: true,  pale: 0.42, grow: [0.0, 0.12],  retreat: [0.68, 0.76],
      kinds: { dome: 2, cups: 2, weed: 2, frond: 1.5, spike: 1, vase: 1.5 } },
    { n: 15, height: [0.3, 0.5],   behind: true,  pale: 0.22, grow: [0.04, 0.16], retreat: [0.65, 0.73],
      kinds: { dome: 1.5, cups: 1.5, weed: 1.5, frond: 1.5, spike: 1, vase: 1.5, antler: 1 } },
    { n: 15, height: [0.5, 0.8],   behind: false, pale: 0.0,  grow: [0.1, 0.22],  retreat: [0.61, 0.69],
      kinds: { dome: 1, cups: 1.5, frond: 1.5, spike: 1, vase: 2, antler: 2, petal: 1.5 } },
    { n: 12, height: [0.76, 1.06], behind: false, pale: 0.0,  grow: [0.14, 0.26], retreat: [0.57, 0.65],
      kinds: { cups: 1, frond: 2, spike: 1, vase: 2, antler: 2.5, petal: 1.5 } },
    { n: 8,  height: [0.98, 1.22], behind: false, pale: 0.0,  grow: [0.18, 0.3],  retreat: [0.53, 0.61],
      kinds: { frond: 2, vase: 2, antler: 3, petal: 1 } },
  ],
  growTime: 0.22,      // how long one coral takes to grow (or withdraw), in phase progress
  sway: 0.02,
  water: '#e4efe9',    // what the far layers fade into
};

// the illustration's colours: base, light, dark, accent (dots, veins, the inside of openings)
const C = {
  yellow:   ['#f2cf3a', '#ffea92', '#c4961a', '#6b5a12'],
  blue:     ['#5a85d6', '#a8c1f2', '#2d4d9c', '#151b34'],
  navy:     ['#25398a', '#5c72c6', '#121c4c', '#9db6ff'],
  orange:   ['#f0905c', '#fcc19a', '#c2623a', '#fff4e6'],
  red:      ['#ea5450', '#f8907f', '#b22f2d', '#ffd8cc'],
  pink:     ['#f29aa7', '#fdd3d9', '#c95c72', '#fff0f2'],
  grey:     ['#a7ada8', '#dcdfdb', '#6a706b', '#34383a'],
  lavender: ['#a497d3', '#d8d1f2', '#695da4', '#3e2850'],
  green:    ['#26473b', '#557f6c', '#122a21', '#86ad98'],
  cream:    ['#efe5c3', '#fff9e6', '#c6b98b', '#2d4d9c'],
};
// mode: 0 plain, 1 pale specks, 2 ringed dots (domes), 3 veins, 4 pale flecks
const KIND_STYLE = {
  antler: { colours: ['orange', 'orange', 'orange', 'yellow'], mode: 1, scale: 1 },
  spike:  { colours: ['navy'], mode: 4, scale: 1 },
  frond:  { colours: ['red', 'red', 'orange'], mode: 3, scale: 1 },
  weed:   { colours: ['green'], mode: 3, scale: 1.05 },
  vase:   { colours: ['blue', 'blue', 'blue', 'lavender', 'grey'], mode: 0, scale: 1 },
  cups:   { colours: ['yellow', 'yellow', 'blue', 'lavender'], mode: 0, scale: 0.5 },
  petal:  { colours: ['pink', 'pink', 'red'], mode: 0, scale: 0.72 },
  dome:   { colours: ['yellow', 'blue', 'cream'], mode: 2, scale: 0.42 },
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const between = (R, [a, b]) => a + (b - a) * R();
const pick = (R, weights) => { const e = Object.entries(weights), sum = e.reduce((a, [, w]) => a + w, 0); let r = R() * sum; for (const [k, w] of e) { if ((r -= w) <= 0) return k; } return e[0][0]; };

// ---------- forms: lists of parts in coral units (base at 0,0) ----------
// strip: { pts: [{ x, y, w, a }], z }   (centre, width, distance grown from the base)
// disc:  { c: [x, y], u: [x, y], v: [x, y], a, z }   (an opening: an ellipse with half-axes u, v)
// dome:  { w, z }

function roundCap(pts, ang) {
  const e = pts[pts.length - 1];
  for (let k = 1; k <= 4; k++) {
    const d = e.w / 2 * k / 4;
    pts.push({ x: e.x + Math.cos(ang) * d, y: e.y + Math.sin(ang) * d, w: e.w * Math.sqrt(Math.max(0, 1 - (k / 4) ** 2)) + 1e-4, a: e.a + d });
  }
}

const BRANCH = {
  antler: { trunks: [1, 2], levels: 4, children: [2, 2], spread: 0.5, ratio: 0.8, len: 0.3, width: 0.075, taper: 0.86, wiggle: 0.18, up: 0.4, minW: 0.03, cap: true },
  spike:  { trunks: [2, 4], levels: 3, children: [1, 2], spread: 0.4, ratio: 0.8, len: 0.36, width: 0.07, taper: 0.45, wiggle: 0.22, up: 0.35, minW: 0.01, cap: false },
  frond:  { trunks: [1, 2], levels: 3, children: [2, 2], spread: 0.5, ratio: 0.78, len: 0.34, width: 0.035, taper: 0.75, wiggle: 0.12, up: 0.25, minW: 0.008, cap: false,
            leaf: { len: 0.11, width: 0.03, angle: 0.95 } },
  weed:   { trunks: [1, 1], levels: 2, children: [1, 2], spread: 0.3, ratio: 0.85, len: 0.48, width: 0.014, taper: 0.7, wiggle: 0.3, up: 0.3, minW: 0.004, cap: false,
            leaf: { len: 0.07, width: 0.01, angle: 0.8 } },
};

function branching(R, K) {
  const parts = []; let budget = 160;
  const leafStrip = (p, ang, len, w) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      pts.push({ x: p.x + Math.cos(ang) * len * t, y: p.y + Math.sin(ang) * len * t, w: w * (1 - 0.85 * t) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.6))), a: p.a + len * t });
    }
    parts.push({ pts, z: 0 });
  };
  const grow = (x, y, ang, len, w, level, a0) => {
    if (budget-- <= 0) return;
    const steps = 6, pts = [];
    for (let i = 0; i <= steps; i++) {
      if (i > 0) {
        ang += (R() - 0.5) * K.wiggle;
        ang += (Math.PI / 2 - ang) * K.up * 0.3;
        x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps;
      }
      pts.push({ x, y, w: w * (1 - (1 - K.taper) * i / steps), a: a0 + len * i / steps, ang });
      if (K.leaf && i > 0) {                              // feather: a pair of leaflets at every step
        const L = K.leaf.len * (1 - 0.35 * level / K.levels) * (0.8 + 0.4 * R());
        leafStrip(pts[i], ang + K.leaf.angle, L, K.leaf.width);
        leafStrip(pts[i], ang - K.leaf.angle, L * (0.85 + 0.3 * R()), K.leaf.width);
      }
    }
    const end = pts[steps];
    const last = level >= K.levels || end.w < K.minW;
    if (last && K.cap) roundCap(pts, ang);
    else if (last) pts.push({ x: x + Math.cos(ang) * end.w, y: y + Math.sin(ang) * end.w, w: 1e-4, a: end.a + end.w });
    parts.push({ pts, z: 0.001 });
    if (last) return;
    const k = K.children[0] + Math.floor(R() * (K.children[1] - K.children[0] + 1));
    for (let j = 0; j < k; j++) {
      const off = k === 1 ? (R() - 0.5) * K.spread : K.spread * ((j / (k - 1)) - 0.5) * 2 * (0.7 + 0.6 * R());
      grow(x, y, ang + off, len * K.ratio * (0.8 + 0.4 * R()), end.w, level + 1, end.a);
    }
  };
  const t = Math.round(between(R, K.trunks));
  for (let j = 0; j < t; j++) {
    const lean = t === 1 ? 0 : (j / (t - 1) - 0.5) * 0.8;
    grow((j - (t - 1) / 2) * 0.05, 0, Math.PI / 2 + lean + (R() - 0.5) * 0.25, K.len * (0.8 + 0.4 * R()), K.width * (0.8 + 0.4 * R()), 1, 0);
  }
  return parts;
}

// tubes ending in openings: a vase (a stem that opens into a fan of tubes) or a low cluster of cups
function tubes(R, vase) {
  const parts = [];
  let baseY = 0, baseA = 0;
  if (vase) {
    const pts = [], h = 0.32 + R() * 0.1, w = 0.14 + R() * 0.05;
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push({ x: Math.sin(t * 2) * 0.01, y: h * t, w: w * (1 + 0.6 * t * t), a: h * t }); }
    parts.push({ pts, z: 0 });
    baseY = h * 0.85; baseA = h * 0.85;
  }
  const n = vase ? 3 + Math.floor(R() * 4) : 6 + Math.floor(R() * 8);
  const order = [...Array(n).keys()].sort(() => R() - 0.5);
  for (let j = 0; j < n; j++) {
    const u = n === 1 ? 0 : j / (n - 1) - 0.5;
    const ang = Math.PI / 2 + u * (vase ? 1.9 : 1.1) + (R() - 0.5) * 0.2;
    const len = vase ? 0.28 + R() * 0.22 : 0.12 + R() * 0.2;
    const w = vase ? 0.13 + R() * 0.05 : 0.09 + R() * 0.05;
    let x = vase ? u * 0.08 : u * 0.55 + (R() - 0.5) * 0.08, y = vase ? baseY : R() * 0.08, a = vase ? baseA : 0, d = ang;
    const pts = [{ x, y, w, a }];
    for (let i = 1; i <= 6; i++) {
      d += (Math.PI / 2 - d) * 0.06;                     // they curve a little upwards
      x += Math.cos(d) * len / 6; y += Math.sin(d) * len / 6; a += len / 6;
      pts.push({ x, y, w: w * (1 + 0.18 * (i / 6) ** 2), a });
    }
    const z = 0.004 * order[j] + 0.002;
    parts.push({ pts, z });
    const e = pts[6], wEnd = e.w / 2;
    parts.push({ c: [e.x, e.y], u: [-Math.sin(d) * wEnd, Math.cos(d) * wEnd], v: [Math.cos(d) * wEnd * 0.42, Math.sin(d) * wEnd * 0.42], a: e.a, z: z + 0.001 });
  }
  return parts;
}

function petals(R) {
  const parts = [], n = 11 + Math.floor(R() * 8);
  for (let j = 0; j < n; j++) {
    const u = j / (n - 1);
    const ang = Math.PI / 2 + (u - 0.5) * 2.3 + (R() - 0.5) * 0.12;
    const len = (0.55 + 0.45 * Math.sin(Math.PI * u)) * (0.85 + 0.3 * R());
    const W = 0.2 + R() * 0.06, pts = [];
    let x = (u - 0.5) * 0.12, y = 0, d = ang;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      if (i > 0) { d += (Math.PI / 2 - d) * 0.05; x += Math.cos(d) * len / 8; y += Math.sin(d) * len / 8; }
      pts.push({ x, y, w: W * Math.sin(Math.PI * (0.12 + 0.6 * t)), a: len * t });
    }
    roundCap(pts, d);
    parts.push({ pts, z: Math.abs(u - 0.5) * 0.03 });   // the outer petals in front
  }
  return parts;
}

const FORMS = {
  antler: (R) => branching(R, BRANCH.antler), spike: (R) => branching(R, BRANCH.spike),
  frond: (R) => branching(R, BRANCH.frond), weed: (R) => branching(R, BRANCH.weed),
  vase: (R) => tubes(R, true), cups: (R) => tubes(R, false), petal: petals,
  dome: (R) => [{ w: 0.75 + R() * 0.35, z: 0 }],
};

export class Reef {
  constructor(frame, centreY, _rd, behind) {
    const R = rng(20261206);
    const A = { position: [], aGeo: [], aAlong: [], aC0: [], aC1: [], aBase: [], aLight: [], aDark: [], aAcc: [] };
    const index = [];

    REEF.layers.forEach((L, li) => {
      const xs = [...Array(L.n).keys()].map((i) => (i + 0.1 + R() * 0.8) / L.n * 1.1 - 0.05);
      for (let i = 0; i < L.n; i++) {
        const kind = pick(R, L.kinds), style = KIND_STYLE[kind];
        const pal = C[style.colours[Math.floor(R() * style.colours.length)]].map(rgb);
        const parts = FORMS[kind](R);
        // to unit height, arrival 0 … 1
        let top = 1e-6, far = 1e-6;
        for (const p of parts) {
          if (p.pts) for (const q of p.pts) { top = Math.max(top, q.y + q.w / 2); far = Math.max(far, q.a); }
          else if (p.c) { top = Math.max(top, p.c[1] + Math.abs(p.v[1]) + Math.abs(p.u[1])); far = Math.max(far, p.a + 0.02); }
          else { top = 1; far = 1; }
        }
        const height = between(R, L.height) * style.scale;
        const coral = [xs[i], (L.behind ? behind : 0) + li * 0.05 + R() * 0.04, height, R()];
        const timing = [between(R, L.grow), between(R, L.retreat), style.mode, L.pale];
        const put = (x, y, z, ox, oy, arrive, side, along, part) => {
          A.position.push(x / top, y / top, z); A.aGeo.push(ox / top, oy / top, arrive, side); A.aAlong.push(along / top, part);
          A.aC0.push(...coral); A.aC1.push(...timing);
          A.aBase.push(...pal[0]); A.aLight.push(...pal[1]); A.aDark.push(...pal[2]); A.aAcc.push(...pal[3]);
          return A.position.length / 3 - 1;
        };
        for (const p of parts) {
          if (p.pts) {                                   // a strip along a branch, tube or petal
            let pl = null, pr = null;
            p.pts.forEach((q, k) => {
              const a = p.pts[Math.max(0, k - 1)], b = p.pts[Math.min(p.pts.length - 1, k + 1)];
              let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
              const nx = -ty * q.w / 2, ny = tx * q.w / 2;
              const vl = put(q.x, q.y, p.z, nx, ny, q.a / far, -1, q.a, 0), vr = put(q.x, q.y, p.z, -nx, -ny, q.a / far, 1, q.a, 0);
              if (pl !== null) index.push(pl, pr, vl, pr, vr, vl);
              pl = vl; pr = vr;
            });
          } else if (p.c) {                              // an opening, revealed from its middle
            const N = 22, c = put(p.c[0], p.c[1], p.z, 0, 0, p.a / far, 0, p.c[1], 1);
            let prev = null;
            for (let k = 0; k <= N; k++) {
              const t = Math.PI * 2 * k / N;
              const x = p.c[0] + p.u[0] * Math.cos(t) + p.v[0] * Math.sin(t), y = p.c[1] + p.u[1] * Math.cos(t) + p.v[1] * Math.sin(t);
              const v = put(x, y, p.z, 0, 0, (p.a + 0.02) / far, 1, y, 1);
              if (prev !== null) index.push(c, prev, v);
              prev = v;
            }
          } else {                                       // a dome, growing outwards from the middle of its base
            const N = 40, c = put(0, 0, p.z, 0, 0, 0, 0, 0, 2);
            let prev = null;
            for (let k = 0; k <= N; k++) {
              const t = Math.PI * k / N;
              const v = put(Math.cos(t) * p.w, Math.sin(t), p.z, 0, 0, 1, 1, Math.sin(t), 2);
              if (prev !== null) index.push(c, prev, v);
              prev = v;
            }
          }
        }
      }
    });

    const g = new THREE.BufferGeometry();
    const size = { position: 3, aGeo: 4, aAlong: 2, aC0: 4, aC1: 4, aBase: 3, aLight: 3, aDark: 3, aAcc: 3 };
    for (const [k, n] of Object.entries(size)) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], n));
    g.setIndex(index);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: {
        uP: { value: -1 }, uTime: { value: 0 }, uViewW: { value: 1 }, uViewH: { value: 1 },
        uGrowTime: { value: REEF.growTime }, uSway: { value: REEF.sway },
        uWater: { value: new THREE.Vector3(...rgb(REEF.water)) },
      },
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    this.group.add(this.mesh);
  }

  // p: the reef phase's progress, 0 … 1 (below 0: not shown)
  update({ p, time, viewW, viewH }) {
    this.mesh.visible = p >= 0 && p <= 1;
    const u = this.material.uniforms;
    u.uP.value = p; u.uTime.value = time; u.uViewW.value = viewW; u.uViewH.value = viewH;
  }
}

const VERT = /* glsl */`
attribute vec4 aGeo;     // offset from the centre line (xy), arrival 0 … 1, side −1 … 1 (openings, domes: 0 middle … 1 rim)
attribute vec2 aAlong;   // distance along the form, part (0 strip, 1 opening, 2 dome)
attribute vec4 aC0;      // coral: x (× frame width), depth, height (× frame height), seed
attribute vec4 aC1;      // grow start, withdraw start, pattern mode, paleness
attribute vec3 aBase, aLight, aDark, aAcc;
uniform float uP, uTime, uViewW, uViewH, uGrowTime, uSway;
varying float vArrive, vSide, vVis, vAlong, vPart, vMode, vPale, vSeed;
varying vec2 vLocal;
varying vec3 vBase, vLight, vDark, vAcc;
void main() {
  float g = clamp((uP - aC1.x) / uGrowTime, 0.0, 1.0);
  float r = clamp((uP - aC1.y) / uGrowTime, 0.0, 1.0);
  float vis = min(g, 1.0 - r);
  vis = vis * vis * (3.0 - 2.0 * vis);
  float arrive = aGeo.z;
  float taper = smoothstep(vis + 1e-4, vis - 0.05, arrive);        // the growing tip narrows
  vec2 local = position.xy + aGeo.xy * taper;
  local.x += sin(uTime * 0.8 + aC0.w * 6.2831 + local.y * 2.5) * uSway * local.y * local.y;
  float S = aC0.z * uViewH;
  vec3 p = vec3((aC0.x - 0.5) * uViewW + local.x * S, -uViewH * 0.51 + local.y * S, aC0.y + position.z);
  vArrive = arrive; vSide = aGeo.w; vVis = vis; vAlong = aAlong.x; vPart = aAlong.y;
  vMode = aC1.z; vPale = aC1.w; vSeed = aC0.w; vLocal = position.xy + aGeo.xy;
  vBase = aBase; vLight = aLight; vDark = aDark; vAcc = aAcc;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uWater;
varying float vArrive, vSide, vVis, vAlong, vPart, vMode, vPale, vSeed;
varying vec2 vLocal;
varying vec3 vBase, vLight, vDark, vAcc;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
vec3 tone(float t) { t = clamp(t, 0.0, 1.0); return t < 0.5 ? mix(vDark, vBase, t * 2.0) : mix(vBase, vLight, (t - 0.5) * 2.0); }
// scattered dots: returns 0 … 1 inside a dot of radius r (× cell), a share of cells has one
float dots(vec2 q, float cell, float share, float r) {
  vec2 g = q / cell, id = floor(g), f = fract(g) - 0.5;
  vec2 o = vec2(hash12(id + vSeed * 17.0), hash12(id + vSeed * 17.0 + 7.3)) - 0.5;
  float d = length(f - o * (0.9 - 2.0 * r));
  return step(hash12(id * 1.7 + vSeed * 5.0), share) * (1.0 - smoothstep(r * 0.75, r, d));
}
void main() {
  if (vVis <= 0.0 || vArrive > vVis) discard;                     // not grown (yet, or any more)
  float s = vSide, as = abs(s);
  float edge = 1.0 - smoothstep(1.0 - max(fwidth(as), 1e-4) * 1.5, 1.0, as);
  vec3 col;
  if (vPart < 0.5) {                                              // branches, tubes, petals: lit from the left
    col = tone(0.6 - 0.34 * s - 0.2 * smoothstep(0.65, 1.0, as));
    if (vMode > 0.5 && vMode < 1.5) col = mix(col, vAcc, dots(vLocal, 0.024, 0.6, 0.2) * 0.9);         // white specks
    if (vMode > 2.5 && vMode < 3.5) col = mix(col, vAcc, (1.0 - smoothstep(0.06, 0.24, as)) * 0.6);   // a pale vein
    if (vMode > 3.5) col = mix(col, vAcc, dots(vLocal, 0.03, 0.35, 0.16) * 0.8);                        // pale flecks
  } else if (vPart < 1.5) {                                       // an opening: a pale rim round a dark hole
    float rim = smoothstep(0.58, 0.72, as);
    col = mix(mix(vAcc, vDark, smoothstep(0.0, 0.58, as) * 0.6), mix(vLight, vBase, smoothstep(0.8, 1.0, as) * 0.5), rim);
  } else {                                                        // a dome, round and dotted with ringed holes
    col = tone(0.64 - 0.28 * vLocal.x - 0.25 * smoothstep(0.6, 1.0, as));
    vec2 g = vLocal * 11.0, id = floor(g), f = fract(g) - 0.5;
    vec2 o = vec2(hash12(id + vSeed * 9.0), hash12(id + vSeed * 9.0 + 3.1)) - 0.5;
    float d = length(f - o * 0.3);
    float ring = (1.0 - smoothstep(0.24, 0.3, d)) * smoothstep(0.13, 0.17, d);
    col = mix(col, vLight, ring * 0.85);
    col = mix(col, vAcc, 1.0 - smoothstep(0.1, 0.14, d));
  }
  // crayon: strokes along the form, and the paper's tooth showing through
  float stroke = noise(vec2(vAlong * 9.0 + vSeed * 31.0, s * 16.0));   // long strokes along the form
  col *= 0.9 + 0.18 * stroke;
  float tooth = noise(vLocal * 420.0 + vSeed * 97.0);
  col = mix(col, vLight * 1.04, step(0.78, tooth) * 0.4);
  col = mix(col, uWater, vPale);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), edge);
}`;
