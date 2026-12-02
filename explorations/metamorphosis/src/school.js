// The school: a dense shoal of painted fish (art/FISH01.png, cut out by tools/make_fish.py) that forms out
// of the column's labyrinth and swims across the frame as you scroll, leaving the column behind it.
//
// It is built from flat, cleverly layered cards: five depth layers, the far ones smaller, paler and
// slower, the near ones large and fast (parallax). Each fish is one instance of a single draw call; its
// shader bends the body in a travelling wave (the tail swings most), varies its colour, breaks part of it
// into square mosaic cells (as in the reference collage), and casts a soft shadow onto the fish behind.
// It appears through a reaction–diffusion front that grows out from the column (uReveal).

import * as THREE from 'three';

export const SCHOOL = {
  layers: [            // far → near. n: fish; size: fish width, × the frame's shorter side; band: school length, × frame width
    { n: 34, size: 0.24, band: 1.7, pale: 0.30 },
    { n: 28, size: 0.34, band: 2.0, pale: 0.17 },
    { n: 22, size: 0.48, band: 2.3, pale: 0.07 },
    { n: 14, size: 0.68, band: 2.7, pale: 0.0 },
    { n: 7,  size: 0.98, band: 3.1, pale: 0.0 },
  ],
  margin: 0.6,         // the school starts and ends this far (× frame width) beyond the frame's edges
  hues: [0, 0, 0, 0, 0.04, -0.05, 0.09, -0.1, 0.5],   // hue turns: most as painted, a few shifted
  mosaicShare: 0.4,    // share of fish partly broken into square cells
  mosaicCells: 30,     // cells across a fish
  wave: 0.055,         // tail swing, × fish width
  shadow: 0.32,        // strength of each fish's shadow on the ones behind
  revealScale: 1.4,    // the labyrinth of the reveal front, tiles per frame height
};

const PAD = 0.1;       // the card is larger than the fish, for the shadow and the swing

const VERT = /* glsl */`
attribute vec4 aVar;     // hue (turns), mosaic, phase, paleness
attribute vec2 aSwim;    // wave speed, wave amount
uniform float uClock, uAspect;
varying vec2 vUv;
varying vec4 vVar;
void main() {
  vUv = uv; vVar = aVar;
  vec3 p = position;                        // x across the fish (-.5 tail … +.5 head, before padding)
  float ph = aVar.z * 6.2831;
  float tail = smoothstep(0.2, -0.55, p.x);
  float wave = sin(uClock * aSwim.x + ph - p.x * 5.5);
  p.y += wave * ${SCHOOL.wave.toFixed(3)} * aSwim.y * tail * tail;
  p.x *= 1.0 - 0.035 * sin(uClock * aSwim.x * 0.5 + ph * 1.7);   // a slight turn of the body
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uFish, uRD;
uniform vec2 uRes;
uniform float uReveal, uRevealScale, uAspect, uShadow;
uniform vec3 uPaper, uTip;
varying vec2 vUv;
varying vec4 vVar;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}
void main() {
  // the reveal: a labyrinth front growing out from the middle of the frame (the column)
  vec2 s = gl_FragCoord.xy / uRes;
  vec2 q = (s - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float rd = texture2D(uRD, q * uRevealScale + vec2(0.13, 0.71)).r;
  float v = uReveal * 1.9 - length(q) * 1.15 - (rd - 0.5) * 0.6;
  if (v <= 0.0) discard;
  float vis = smoothstep(0.0, max(fwidth(v), 1e-4) * 1.5, v);

  vec2 uv = (vUv - 0.5) * (1.0 + 2.0 * ${PAD.toFixed(2)}) + 0.5;
  vec4 c = vec4(0.0);
  if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) c = texture2D(uFish, uv);

  // mosaic: square cells over patches of the body
  float cellsX = ${SCHOOL.mosaicCells.toFixed(1)};
  vec2 cells = vec2(cellsX, cellsX / uAspect);
  vec2 cell = floor(uv * cells);
  float blot = noise(uv * 3.2 + vVar.z * 17.0);
  if (c.a > 0.0 && blot < vVar.y) {
    vec4 m = texture2D(uFish, (cell + 0.5) / cells);
    float j = (hash12(cell + vVar.z * 31.0) - 0.5) * 0.22;
    vec2 g = fract(uv * cells);
    float grout = smoothstep(0.0, 0.06, min(min(g.x, g.y), min(1.0 - g.x, 1.0 - g.y)));
    c.rgb = clamp(m.rgb * (1.0 + j), 0.0, 1.0) * mix(0.86, 1.0, grout);
  }
  c.rgb = hueTurn(c.rgb, vVar.x * 6.2831);
  c.rgb = mix(c.rgb, uPaper, vVar.w);

  // its own soft shadow, falling down and right onto what is behind
  float sh = texture2D(uFish, uv - vec2(0.035, -0.05), 4.0).a * uShadow * (1.0 - vVar.w);
  float a = c.a + sh * (1.0 - c.a);
  if (a <= 0.003) discard;
  vec3 col = c.rgb * c.a / a;              // the shadow is black

  // the front's edge: a pink rim, as the labyrinth turns into skin
  float rim = 1.0 - smoothstep(0.0, 0.07, v);
  col = mix(col, uTip, rim * 0.9 * step(0.02, c.a));
  gl_FragColor = vec4(col, a * vis);
}`;

// a small seeded random, so the school is the same on every visit
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

export class School {
  constructor(frame, centreY, fishTexture, rdTexture) {
    this.frame = frame;
    const img = fishTexture.image;
    this.aspect = img.width / img.height;
    fishTexture.colorSpace = THREE.NoColorSpace;
    fishTexture.anisotropy = 4;
    const k = 1 + 2 * PAD;
    const geo = new THREE.PlaneGeometry(k, k / this.aspect, 24, 1);

    const R = rng(20261204), fish = [];
    SCHOOL.layers.forEach((L, layer) => {
      const ys = [...Array(L.n).keys()].map((i) => (i + 0.15 + R() * 0.7) / L.n);
      for (let i = 0; i < L.n; i++) {
        const peak = (R() + R() + R()) / 3;              // dense in the middle of the school, sparse at its ends
        fish.push({
          layer, L,
          u: (0.15 + 0.7 * peak + (R() - 0.5) * 0.3) * L.band,
          y: ys.splice(Math.floor(R() * ys.length), 1)[0] * 1.2 - 0.1,
          size: L.size * (0.82 + R() * 0.36),
          tilt: (R() - 0.5) * 0.18,
          hue: SCHOOL.hues[Math.floor(R() * SCHOOL.hues.length)] + (R() - 0.5) * 0.03,
          mosaic: R() < SCHOOL.mosaicShare ? 0.3 + R() * 0.55 : 0,
          phase: R(),
          swim: [3.4 + R() * 1.6, 0.7 + R() * 0.6],
          bob: R() * 6.28,
          order: layer + R() * 0.5,
        });
      }
    });
    fish.sort((a, b) => a.order - b.order);        // far ones drawn first
    this.fish = fish;

    const n = fish.length;
    const aVar = new Float32Array(n * 4), aSwim = new Float32Array(n * 2);
    fish.forEach((f, i) => {
      aVar.set([f.hue, f.mosaic, f.phase, f.L.pale], i * 4);
      aSwim.set(f.swim, i * 2);
    });
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(aVar, 4));
    geo.setAttribute('aSwim', new THREE.InstancedBufferAttribute(aSwim, 2));

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uFish: { value: fishTexture }, uRD: { value: rdTexture },
        uRes: { value: new THREE.Vector2(1, 1) }, uClock: { value: 0 },
        uReveal: { value: 0 }, uRevealScale: { value: SCHOOL.revealScale },
        uAspect: { value: this.aspect }, uShadow: { value: SCHOOL.shadow },
        uPaper: { value: new THREE.Vector3(0xfb / 255, 0xfa / 255, 0xf6 / 255) },
        uTip: { value: new THREE.Vector3(1, 0x48 / 255, 0xb0 / 255) },
      },
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    this.group.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
    this.z = new THREE.Vector3(0, 0, 1);
  }

  // travel: 0 … 1, the school from beyond the left edge to beyond the right; reveal: 0 … 1
  update({ travel, reveal, clock, viewW, viewH, res }) {
    const u = this.material.uniforms;
    u.uReveal.value = reveal; u.uClock.value = clock; u.uRes.value.copy(res);
    this.mesh.visible = reveal > 0 && travel < 1;
    if (!this.mesh.visible) return;
    const base = Math.min(viewW, viewH), M = SCHOOL.margin;
    this.fish.forEach((f, i) => {
      const W = f.L.band;
      const x = f.u - W - M + travel * (W + 1 + 2 * M) + 0.012 * Math.sin(clock * 0.7 + f.bob);
      const y = f.y + 0.012 * Math.sin(clock * 0.9 + f.bob * 1.3);
      const size = f.size * base;
      this.p.set((x - 0.5) * viewW, (y - 0.5) * viewH, i * 0.001);
      this.q.setFromAxisAngle(this.z, f.tilt + 0.04 * Math.sin(clock * 0.6 + f.bob));
      this.s.set(size, size, 1);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
