// The reef: a profusion of coral that grows up from the bottom of the frame as the column turns, covers
// it, and grows back down as you keep scrolling. The corals are drawn in code (no painting needed):
// branching staghorn, dense sea fans, fingers and domed brain corals, in the fish's colours, patterned
// with the same reaction–diffusion labyrinth (data/rd_field.png), some broken into mosaic squares.
//
// Each coral grows along its branches from the base to the tips (and withdraws tips first), with a
// tapering, rounded growing tip, and sways a little. Far layers grow behind the column (glimpsed between
// its arms), near layers in front of it. All of it is one draw call: every vertex carries its coral's
// placement, timing and colours, and the shader places it in the frame, so it fits any window shape.

import * as THREE from 'three';

export const REEF = {
  layers: [            // far → near. n: corals; height: × the frame height; grow, retreat: when each starts (phase progress)
    { n: 16, height: [0.22, 0.42], behind: true,  pale: 0.26, grow: [0.0, 0.12],  retreat: [0.68, 0.76] },
    { n: 13, height: [0.32, 0.58], behind: true,  pale: 0.13, grow: [0.04, 0.16], retreat: [0.65, 0.73] },
    { n: 12, height: [0.48, 0.78], behind: false, pale: 0.0,  grow: [0.1, 0.22],  retreat: [0.61, 0.69] },
    { n: 9,  height: [0.7, 1.0],   behind: false, pale: 0.0,  grow: [0.14, 0.26], retreat: [0.57, 0.65] },
    { n: 6,  height: [0.95, 1.3],  behind: false, pale: 0.0,  grow: [0.18, 0.3],  retreat: [0.53, 0.61] },
  ],
  growTime: 0.22,      // how long one coral takes to grow (or withdraw), in phase progress
  kinds: { staghorn: 0.34, fan: 0.3, finger: 0.18, brain: 0.18 },   // shares
  mosaicShare: 0.25,
  sway: 0.025,
};

// colour sets from the fish: base, tip, pattern
const PALETTES = [
  ['#c0245e', '#ff7eb3', '#fff2d9'], ['#e8344e', '#ff8a4c', '#ffd3e2'], ['#1d4a3a', '#9ed27a', '#0f2a22'],
  ['#2f7d5b', '#7fe0c9', '#ff7eb3'], ['#9b4fb8', '#ff7eb3', '#ffd3e2'], ['#ff5a3c', '#ffd75e', '#c0245e'],
  ['#c13a8f', '#ffb3d1', '#5fae6e'], ['#3fb8a8', '#d9fff4', '#1d4a3a'], ['#ff4f9a', '#ffd3e2', '#e8344e'],
  ['#5fae6e', '#e6f5b8', '#c0245e'],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const KINDS = {
  //          trunks  levels children spread ratio  len   width  taper wiggle up    minW
  staghorn: { trunks: [1, 2], levels: 5, children: [2, 3], spread: 0.55, ratio: 0.78, len: 0.32, width: 0.08, taper: 0.62, wiggle: 0.25, up: 0.25, minW: 0.012 },
  fan:      { trunks: [2, 3], levels: 7, children: [2, 2], spread: 0.5,  ratio: 0.8,  len: 0.22, width: 0.045, taper: 0.7, wiggle: 0.35, up: 0.06, minW: 0.006 },
  finger:   { trunks: [3, 6], levels: 2, children: [1, 2], spread: 0.3,  ratio: 0.85, len: 0.42, width: 0.12, taper: 0.82, wiggle: 0.14, up: 0.55, minW: 0.03 },
};

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const between = (R, [a, b]) => a + (b - a) * R();

// A branching coral as strips of points {x, y, w, a}: centre, width, distance grown from the base.
function branching(R, K) {
  const strips = []; let budget = 220;
  const grow = (x, y, ang, len, w, level, a0) => {
    if (budget-- <= 0) return;
    const steps = 6, pts = [];
    for (let i = 0; i <= steps; i++) {
      if (i > 0) {
        ang += (R() - 0.5) * K.wiggle;
        ang += (Math.PI / 2 - ang) * K.up * 0.3;
        x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps;
      }
      pts.push({ x, y, w: w * (1 - (1 - K.taper) * i / steps), a: a0 + len * i / steps });
    }
    const end = pts[steps];
    const last = level >= K.levels || end.w < K.minW;
    if (last) pts.push({ x: x + Math.cos(ang) * end.w * 0.5, y: y + Math.sin(ang) * end.w * 0.5, w: end.w * 0.35, a: end.a + end.w * 0.5 });
    strips.push(pts);
    if (last) return;
    const k = K.children[0] + Math.floor(R() * (K.children[1] - K.children[0] + 1));
    for (let j = 0; j < k; j++) {
      const off = k === 1 ? (R() - 0.5) * K.spread : K.spread * ((j / (k - 1)) - 0.5) * 2 * (0.7 + 0.6 * R());
      grow(x, y, ang + off, len * K.ratio * (0.8 + 0.4 * R()), end.w, level + 1, end.a);
    }
  };
  const t = Math.round(between(R, K.trunks));
  for (let j = 0; j < t; j++) {
    const lean = t === 1 ? 0 : (j / (t - 1) - 0.5) * 0.9;
    grow((j - (t - 1) / 2) * 0.04, 0, Math.PI / 2 + lean + (R() - 0.5) * 0.3, K.len * (0.8 + 0.4 * R()), K.width * (0.8 + 0.4 * R()), 1, 0);
  }
  // to unit height, arrival 0 … 1
  let top = 1e-6, far = 1e-6;
  for (const s of strips) for (const p of s) { top = Math.max(top, p.y + p.w / 2); far = Math.max(far, p.a); }
  for (const s of strips) for (const p of s) { p.x /= top; p.y /= top; p.w /= top; p.a /= far; }
  return strips;
}

export class Reef {
  constructor(frame, centreY, rdTexture, behind) {
    const R = rng(20261205);
    const pos = [], geo = [], c0 = [], c1 = [], misc = [], col1 = [], col2 = [], col3 = [], index = [];
    const kinds = Object.entries(REEF.kinds);
    const pickKind = () => { let r = R(), acc = 0; for (const [k, w] of kinds) { acc += w; if (r <= acc) return k; } return kinds[0][0]; };

    REEF.layers.forEach((L, li) => {
      const xs = [...Array(L.n).keys()].map((i) => (i + 0.1 + R() * 0.8) / L.n * 1.1 - 0.05);
      for (let i = 0; i < L.n; i++) {
        let kind = pickKind();
        while (kind === 'brain' && li >= 3) kind = pickKind();   // domes only in the far and middle layers
        const pal = PALETTES[Math.floor(R() * PALETTES.length)].map(rgb);
        const coral = [xs[i], (L.behind ? behind : 0) + li * 0.01 + R() * 0.009, between(R, L.height), R()];
        const timing = [between(R, L.grow), between(R, L.retreat), 0.35 + R() * 0.5, 2 + R() * 3];
        const extra = [L.pale, kind === 'brain' ? 1 : 0, kind !== 'brain' && R() < REEF.mosaicShare ? 1 : 0];
        const push = (x, y, nx, ny, a, side) => {
          pos.push(x, y, 0); geo.push(nx, ny, a, side);
          c0.push(...coral); c1.push(...timing); misc.push(...extra);
          col1.push(...pal[0]); col2.push(...pal[1]); col3.push(...pal[2]);
          return pos.length / 3 - 1;
        };
        if (kind === 'brain') {                          // a dome, growing outwards from the middle of its base
          const w = 0.7 + R() * 0.3, N = 36;
          const centre = push(0, 0, 0, 0, 0, 0);
          let prev = null;
          for (let k = 0; k <= N; k++) {
            const th = Math.PI * k / N;
            const v = push(Math.cos(th) * w, Math.sin(th), 0, 0, 1, 1);
            if (prev !== null) index.push(centre, prev, v);
            prev = v;
          }
          coral[2] *= 0.4;                               // domes stay low
          for (let k = c0.length - (N + 2) * 4; k < c0.length; k += 4) c0[k + 2] = coral[2];
        } else {
          for (const s of branching(R, KINDS[kind])) {
            let prevL = null, prevR = null;
            s.forEach((p, k) => {
              const a = s[Math.max(0, k - 1)], b = s[Math.min(s.length - 1, k + 1)];
              let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
              const nx = -ty * p.w / 2, ny = tx * p.w / 2;
              const vl = push(p.x, p.y, nx, ny, p.a, -1), vr = push(p.x, p.y, -nx, -ny, p.a, 1);
              if (prevL !== null) index.push(prevL, prevR, vl, prevR, vr, vl);
              prevL = vl; prevR = vr;
            });
          }
        }
      }
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aGeo', new THREE.Float32BufferAttribute(geo, 4));
    g.setAttribute('aC0', new THREE.Float32BufferAttribute(c0, 4));
    g.setAttribute('aC1', new THREE.Float32BufferAttribute(c1, 4));
    g.setAttribute('aMisc', new THREE.Float32BufferAttribute(misc, 3));
    g.setAttribute('aCol1', new THREE.Float32BufferAttribute(col1, 3));
    g.setAttribute('aCol2', new THREE.Float32BufferAttribute(col2, 3));
    g.setAttribute('aCol3', new THREE.Float32BufferAttribute(col3, 3));
    g.setIndex(index);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: {
        uP: { value: -1 }, uTime: { value: 0 }, uViewW: { value: 1 }, uViewH: { value: 1 },
        uGrowTime: { value: REEF.growTime }, uSway: { value: REEF.sway },
        uRD: { value: rdTexture }, uPaper: { value: new THREE.Vector3(0xfb / 255, 0xfa / 255, 0xf6 / 255) },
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
attribute vec4 aGeo;     // offset from the branch's centre line (xy), arrival 0 … 1, side −1 … 1
attribute vec4 aC0;      // coral: x (× frame width), depth, height (× frame height), seed
attribute vec4 aC1;      // grow start, withdraw start, pattern amount, pattern scale
attribute vec3 aMisc;    // paleness, brain (1), mosaic (1)
attribute vec3 aCol1, aCol2, aCol3;
uniform float uP, uTime, uViewW, uViewH, uGrowTime, uSway;
varying float vArrive, vSide, vVis;
varying vec2 vLocal;
varying vec4 vC1;
varying vec3 vMisc, vCol1, vCol2, vCol3;
varying float vSeed;
void main() {
  float g = clamp((uP - aC1.x) / uGrowTime, 0.0, 1.0);
  float r = clamp((uP - aC1.y) / uGrowTime, 0.0, 1.0);
  float vis = min(g, 1.0 - r);
  vis = vis * vis * (3.0 - 2.0 * vis);
  float arrive = aGeo.z;
  float taper = smoothstep(vis + 1e-4, vis - 0.05, arrive);        // the growing tip narrows
  vec2 local = position.xy + aGeo.xy * mix(taper, 1.0, aMisc.y);
  local.x += sin(uTime * 0.8 + aC0.w * 6.2831 + local.y * 2.5) * uSway * local.y * local.y;
  float S = aC0.z * uViewH;
  vec3 p = vec3((aC0.x - 0.5) * uViewW + local.x * S, -uViewH * 0.51 + local.y * S, aC0.y);
  vArrive = arrive; vSide = aGeo.w; vVis = vis; vLocal = position.xy;
  vC1 = aC1; vMisc = aMisc; vCol1 = aCol1; vCol2 = aCol2; vCol3 = aCol3; vSeed = aC0.w;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uRD;
uniform vec3 uPaper;
varying float vArrive, vSide, vVis;
varying vec2 vLocal;
varying vec4 vC1;
varying vec3 vMisc, vCol1, vCol2, vCol3;
varying float vSeed;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  if (vVis <= 0.0 || vArrive > vVis) discard;                     // not grown (yet, or any more)
  float side = abs(vSide);
  float edge = 1.0 - smoothstep(1.0 - max(fwidth(side), 1e-4) * 1.5, 1.0, side);
  vec2 L = vLocal;
  float along = vArrive;
  if (vMisc.z > 0.5) { L = (floor(L * 64.0) + 0.5) / 64.0; along = clamp(L.y, 0.0, 1.0); }   // mosaic squares
  vec3 col = mix(vCol1, vCol2, smoothstep(0.0, 1.0, along));
  float rd = texture2D(uRD, L * vC1.w + vSeed * 7.31).r;
  float pat = vMisc.y > 0.5 ? smoothstep(0.42, 0.58, rd) : smoothstep(0.62, 0.74, rd) * vC1.z;
  col = mix(col, vCol3, pat);
  if (vMisc.z > 0.5) col *= 0.9 + 0.2 * hash12(floor(vLocal * 64.0) + vSeed * 13.0);
  col *= 0.72 + 0.28 * sqrt(max(0.0, 1.0 - side * side));       // rounded: darker at the sides
  col *= 0.93 + 0.14 * noise(vLocal * 55.0 + vSeed * 40.0);      // a painted grain
  col = mix(col, uPaper, vMisc.x);
  gl_FragColor = vec4(col, edge);
}`;
