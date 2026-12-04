// The school: a dense shoal of fish (art/FISH02.png, rigged by tools/make_fish_rig.py) that comes out from
// behind the column's left side as it turns, crowds the frame and swims on, leaving the column behind.
//
// Built from flat, layered cards: five depth layers, the far ones smaller, paler and slower, the near ones
// large and fast (parallax). Each fish is one instance of a single draw call, made of two cards: its body
// and its pectoral fin (taken off the body picture, the body painted in under it). The shader moves the
// fins: the tail sweeps about its join with the body, the dorsal and lower fins ripple, the body flexes
// with the tail, and the pectoral fin flutters about its hinge, folding towards the body. It also varies
// each fish's colour and casts a soft shadow onto the fish behind.
// The far layers swim behind the column (glimpsed between its arms) and arrive first; the near layers
// follow in front of it and cover the frame. Every fish enters beyond the left edge and leaves beyond the
// right, so none appears or vanishes in view. (The first, painted fish: school-v1.js.)

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SCHOOL = {
  layers: [            // far → near. n: fish; size: fish width, × the frame's shorter side; band: school length, × frame width
                       // behind: swims behind the column; from, to: the part of the school phase in which it crosses
    { n: 34, size: 0.24, band: 1.7, pale: 0.30, behind: true,  from: 0.0,  to: 0.72 },
    { n: 28, size: 0.34, band: 2.0, pale: 0.17, behind: true,  from: 0.03, to: 0.78 },
    { n: 28, size: 0.48, band: 2.3, pale: 0.07, behind: false, from: 0.16, to: 0.92 },
    { n: 18, size: 0.68, band: 2.7, pale: 0.0,  behind: false, from: 0.2,  to: 0.96 },
    { n: 8,  size: 0.98, band: 3.1, pale: 0.0,  behind: false, from: 0.24, to: 1.0 },
  ],
  margin: 0.75,        // the school starts and ends this far (× frame width) beyond the frame's edges
  hues: [0, 0, 0, 0, 0.04, -0.05, 0.08, -0.08, 0.42, 0.55],   // hue turns: most as painted, a few shifted
  tail: 0.3,           // tail sweep, radians
  fins: 0.012,         // dorsal and lower fin ripple, × fish width
  flutter: 0.22,       // pectoral fin, radians
  shadow: 0.32,        // strength of each fish's shadow on the ones behind
  water: '#fbfaf6',    // what the far fish fade into (the paper)
};

const PAD = 0.1;       // the body's card is larger than the fish, for the shadow and the sweep

const VERT = /* glsl */`
attribute float aPart;   // 0 body, 1 pectoral fin
attribute vec4 aVar;     // hue (turns), unused, phase, paleness
attribute vec2 aSwim;    // stroke speed, stroke amount
uniform float uClock, uAspect, uTailA, uFinA, uFlutter;
uniform vec2 uTail, uHinge;
uniform vec4 uBody;      // the body's oval: centre, half-axes (in the picture's 0 … 1)
varying vec2 vUv;
varying vec4 vVar;
varying float vPart;
vec2 toLocal(vec2 f) { return vec2(f.x - 0.5, (f.y - 0.5) / uAspect); }
vec2 rot(vec2 p, vec2 c, float a) { float s = sin(a), k = cos(a); vec2 d = p - c; return c + vec2(k * d.x - s * d.y, s * d.x + k * d.y); }
void main() {
  vUv = uv; vVar = aVar; vPart = aPart;
  float t = uClock * aSwim.x + aVar.z * 6.2831;
  vec3 p = position;
  if (aPart < 0.5) {
    vec2 f = (uv - 0.5) * ${(1 + 2 * PAD).toFixed(2)} + 0.5;              // where in the fish picture
    float tw = smoothstep(uTail.x + 0.04, uTail.x - 0.1, f.x);             // the tail
    p.xy = rot(p.xy, toLocal(uTail), sin(t) * uTailA * aSwim.y * tw);
    vec2 e = (f - uBody.xy) / uBody.zw;
    float fin = smoothstep(1.0, 1.35, dot(e, e)) * (1.0 - tw);            // dorsal and lower fins
    p.y += sin(t * 1.25 - f.x * 10.0) * uFinA * fin * sign(e.y);
    p.x += sin(t * 1.1 - f.y * 8.0) * uFinA * 0.7 * fin;
    float flex = smoothstep(uTail.x + 0.28, uTail.x, f.x) * (1.0 - tw);   // the body follows the tail
    p.y += sin(t - 0.6) * 0.012 * flex * aSwim.y;
  } else {
    vec2 h = toLocal(uHinge);                                              // the pectoral fin, on its hinge
    float c = t * 1.7 + 1.3;
    vec2 q = p.xy;
    q.x = h.x + (q.x - h.x) * (0.84 + 0.16 * cos(c));
    p.xy = rot(q, h, sin(c) * uFlutter);
  }
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uFish, uFin;
uniform float uShadow;
uniform vec3 uWater;
varying vec2 vUv;
varying vec4 vVar;
varying float vPart;
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}
void main() {
  vec4 c = vec4(0.0);
  float sh;
  if (vPart < 0.5) {
    vec2 uv = (vUv - 0.5) * ${(1 + 2 * PAD).toFixed(2)} + 0.5;
    if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) c = texture2D(uFish, uv);
    c.a *= smoothstep(0.0, 0.01, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
    sh = texture2D(uFish, uv - vec2(0.035, -0.05), 4.0).a * uShadow;     // onto the fish behind
  } else {
    c = texture2D(uFin, vUv);
    c.a *= smoothstep(0.0, 0.03, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));   // never a hard edge at the card's border
    sh = texture2D(uFin, vUv - vec2(0.05, -0.07), 3.0).a * 0.22;         // onto its own body
  }
  c.rgb = hueTurn(c.rgb, vVar.x * 6.2831);
  c.rgb = mix(c.rgb, uWater, vVar.w);
  sh *= 1.0 - vVar.w;
  float a = c.a + sh * (1.0 - c.a);
  if (a <= 0.003) discard;
  gl_FragColor = vec4(c.rgb * c.a / a, a);
}`;

// a small seeded random, so the school is the same on every visit
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

export class School {
  behind = -20;   // depth (along the view, from the school's plane) of the far layers; set by main.js
  front = 0;      // and of the near layers

  // bodyTexture, finTexture: data/fish/fish02(-fin).webp; rig: data/fish/fish02.json
  // layers: SCHOOL.layers, or others (the reef's one fish: a single layer of one)
  constructor(frame, centreY, bodyTexture, finTexture, rig, layers = SCHOOL.layers) {
    this.frame = frame;
    this.aspect = rig.aspect;
    for (const t of [bodyTexture, finTexture]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; }
    const k = 1 + 2 * PAD, A = rig.aspect;
    const body = new THREE.PlaneGeometry(k, k / A, 32, 20);
    const [u0, v0, u1, v1] = rig.fin;
    const fin = new THREE.PlaneGeometry(u1 - u0, (v1 - v0) / A, 6, 4);
    fin.translate((u0 + u1) / 2 - 0.5, ((v0 + v1) / 2 - 0.5) / A, 0.0005);
    body.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(body.attributes.position.count).fill(0), 1));
    fin.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(fin.attributes.position.count).fill(1), 1));
    const geo = mergeGeometries([body, fin]);

    const R = rng(20261204), fish = [];
    layers.forEach((L, layer) => {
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
    fish.forEach((f, i) => {                    // drawn in this order: far (behind the column) first
      aVar.set([f.hue, 0, f.phase, f.L.pale], i * 4);
      aSwim.set(f.swim, i * 2);
    });
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(aVar, 4));
    geo.setAttribute('aSwim', new THREE.InstancedBufferAttribute(aSwim, 2));

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: true, depthWrite: false,     // hidden by the column's arms while behind it
      uniforms: {
        uFish: { value: bodyTexture }, uFin: { value: finTexture }, uClock: { value: 0 },
        uAspect: { value: A }, uShadow: { value: SCHOOL.shadow },
        uTail: { value: new THREE.Vector2(...rig.tail) }, uHinge: { value: new THREE.Vector2(...rig.hinge) },
        uBody: { value: new THREE.Vector4(...rig.body) },
        uTailA: { value: SCHOOL.tail }, uFinA: { value: SCHOOL.fins }, uFlutter: { value: SCHOOL.flutter },
        uWater: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(SCHOOL.water.slice(i, i + 2), 16) / 255)) },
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

  // p: the school's progress, 0 … 1 (below 0: not shown)
  // place fish i directly (x, y in the school's plane, size: its width), for a fish steered by someone else
  place(i, x, y, size, tilt, clock) {
    this.material.uniforms.uClock.value = clock;
    this.p.set(x, y, 0); this.q.setFromAxisAngle(this.z, tilt); this.s.set(size, size, 1);
    this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update({ p, clock, viewW, viewH }) {
    this.material.uniforms.uClock.value = clock;
    this.mesh.visible = p >= 0 && p <= 1;
    if (!this.mesh.visible) return;
    const base = Math.min(viewW, viewH), M = SCHOOL.margin;
    this.fish.forEach((f, i) => {
      const W = f.L.band;
      const travel = THREE.MathUtils.clamp((p - f.L.from) / (f.L.to - f.L.from), 0, 1);   // 0, 1: beyond the edges
      const x = f.u - W - M + travel * (W + 1 + 2 * M) + 0.012 * Math.sin(clock * 0.7 + f.bob);
      const y = f.y + 0.012 * Math.sin(clock * 0.9 + f.bob * 1.3);
      const size = f.size * base;
      const z = (f.L.behind ? this.behind : this.front) + i * 0.001;
      this.p.set((x - 0.5) * viewW, (y - 0.5) * viewH, z);
      this.q.setFromAxisAngle(this.z, f.tilt + 0.04 * Math.sin(clock * 0.6 + f.bob));
      this.s.set(size, size, 1);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
