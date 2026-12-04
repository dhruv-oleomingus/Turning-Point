// The reef: the clay-like corals of art/CORALS_3D.png (cut out with their soft shadows and packed into
// data/coral-3d/corals.webp by tools/make_corals_3d.py), set out in layers that slide up from below the
// frame one after another as the column turns, as in art/REEF_SAMPLE.png; then slide back down.
//
// The corals rise first: two layers behind the column (glimpsed between its arms), three in front of it.
// Then the water slides up behind them: a picture (data/reef/water.png, yours to paint) in front of the
// column, so the reef becomes a scene of its own. Then the water slides down, and the corals after it.
// Each coral is a card cut from one texture (one draw call), stood on its foot in the sand at its natural
// size, sometimes mirrored, swaying a little; the leafy ones sway and wobble more, the more you scroll.
// The front row is the brain-like corals. A coral's solid part also hides what is behind it (a depth pass). Everything starts and ends below the frame, so nothing appears or vanishes
// in view. (Earlier versions: reef-v1.js, reef-v2.js (drawn), reef-v3.js (crayon).)

import * as THREE from 'three';

export const REEF = {
  layers: [            // far → near.  base: where a coral's foot stands (× frame height, 0 = bottom edge);
                       // height: × frame height, for a coral of natural size 1; tall: share of upright corals;
                       // behind: behind the column; pale: washed into the water; in, out: when it slides up, down;
                       // leafy: how many of its corals are leafy ones (they sway most); only: the corals it may use
    { n: 8, base: [0.25, 0.45],  height: [0.45, 0.62], tall: 0.85, behind: true,  pale: 0.3,  in: [0.0, 0.18],  out: [0.8, 0.97] },
    { n: 7, base: [0.1, 0.25],   height: [0.42, 0.58], tall: 0.75, behind: true,  pale: 0.15, in: [0.04, 0.22], out: [0.78, 0.94] },
    { n: 7, base: [0.2, 0.3],    height: [0.38, 0.52], tall: 0.85, behind: false, pale: 0.28, in: [0.03, 0.21], out: [0.75, 0.9], leafy: 1 },
    { n: 7, base: [0.08, 0.15],  height: [0.55, 0.72], tall: 0.9,  behind: false, pale: 0.0,  in: [0.0, 0.18],  out: [0.72, 0.88], leafy: 2 },
    { n: 8, base: [-0.07, 0.0],  height: [0.5, 0.66],  tall: 0,    behind: false, pale: 0.0,  in: [0.08, 0.26], out: [0.68, 0.84],
      only: ['yellow-brain', 'yellow-brain', 'green-dome', 'green-dome', 'yellow-cups', 'cream-rock', 'blue-yellow-polyps', 'blue-tubes'] },
  ],
  leafy: ['orange-frond', 'green-seaweed', 'green-cactus', 'green-sprouts'],
  sink: 0.06,          // corals stand this far (× their height) into the sand
  stagger: 0.03,       // corals of a layer start up to this much apart (phase progress)
  sway: 0.012,         // sway at the top, × the coral's width
  leafSway: 0.05,      // the leafy ones' sway; scrolling makes it up to stir × as much
  stir: 3,
  tilt: 0.04,          // radians, at most
  water: { in: [0.25, 0.42], out: [0.6, 0.74] },   // the water picture slides up, and down
};

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const between = (R, [a, b]) => a + (b - a) * R();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const easeOut = (t) => 1 - (1 - t) ** 3, easeIn = (t) => t * t * t;

export class Reef {
  // texture: data/coral/corals.webp; parts: data/coral/corals.json's parts; behind: depth behind the column
  // texture, parts: data/coral-3d/corals.webp, .json; waterTexture: data/reef/water.png; behind: depth behind the column
  constructor(frame, centreY, texture, parts, behind, waterTexture) {
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = 4;
    const R = rng(20261207);
    const tall = parts.filter((p) => p.tall), low = parts.filter((p) => !p.tall);
    this.corals = [];
    REEF.layers.forEach((L, li) => {
      const xs = [...Array(L.n).keys()].map((i) => (i + 0.15 + R() * 0.7) / L.n * 1.16 - 0.08).sort(() => R() - 0.5);
      let last = null;
      for (let i = 0; i < L.n; i++) {
        let part;
        const byName = (n) => parts.find((p) => p.name === n);
        if (i < (L.leafy || 0)) part = byName(REEF.leafy[Math.floor(R() * 3)]);       // frond, seaweed or cactus
        else if (L.only) part = byName(L.only[Math.floor(R() * L.only.length)]);
        else do { const set = R() < L.tall ? tall : low; part = set[Math.floor(R() * set.length)]; } while (part === last && parts.length > 1);
        last = part;
        const h = between(R, L.height) * part.size;
        this.corals.push({
          L, part, x: xs[i], base: between(R, L.base) - (part.foot + REEF.sink) * h, h, w: h * part.aspect,
          flip: R() < 0.5, tilt: (R() - 0.5) * 2 * REEF.tilt, seed: R(),
          delay: R() * REEF.stagger, z: (L.behind ? behind : 0) + li * 0.05 + i * 0.001,
        });
      }
    });

    const n = this.corals.length;
    const geo = new THREE.PlaneGeometry(1, 1, 1, 8);
    geo.translate(0, 0.5, 0);                     // stands on its base
    const aUV = new Float32Array(n * 4), aMisc = new Float32Array(n * 4);
    this.corals.forEach((c, i) => {
      aUV.set(c.part.uv, i * 4);
      aMisc.set([c.L.pale, c.flip ? 1 : 0, c.seed, REEF.leafy.includes(c.part.name) ? -REEF.leafSway : REEF.sway], i * 4);
    });
    geo.setAttribute('aUV', new THREE.InstancedBufferAttribute(aUV, 4));
    geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(aMisc, 4));
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: true, depthWrite: false,
      uniforms: {
        uTex: { value: texture }, uTime: { value: 0 }, uStir: { value: 0 },
        uWater: { value: new THREE.Vector3(...rgb('#c2e3d2')) },
      },
    });
    // the water: a picture the size of the frame, in front of the column, behind the corals
    waterTexture.colorSpace = THREE.SRGBColorSpace;
    this.waterAspect = waterTexture.image.width / waterTexture.image.height;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: waterTexture, transparent: true, depthWrite: true }));   // hides all behind it
    this.water.frustumCulled = false;
    this.water.renderOrder = 14;
    this.mesh = new THREE.InstancedMesh(geo, this.material, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    // the solid part of each coral, written to depth only: it hides fish swimming behind it
    this.depth = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: DEPTH_FRAG, colorWrite: false, depthWrite: true,
      uniforms: { uTex: { value: texture }, uTime: this.material.uniforms.uTime },
    }), n);
    this.depth.instanceMatrix = this.mesh.instanceMatrix;
    this.depth.frustumCulled = false;
    this.group.add(this.water, this.depth, this.mesh);
    this.frontOfColumn = -32.3 - behind;         // just in front of the column (behind = −(16 + radius + 0.6))
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
    this.zAxis = new THREE.Vector3(0, 0, 1);
  }

  // p: the reef phase's progress, 0 … 1 (below 0: not shown)
  // stir: 0 … 1, how fast the visitor is scrolling
  update({ p, time, viewW, viewH, stir = 0 }) {
    this.material.uniforms.uStir.value = stir;
    this.mesh.visible = this.water.visible = this.depth.visible = p >= 0 && p <= 1;
    this.material.uniforms.uTime.value = time;
    if (!this.mesh.visible) return;
    const W = REEF.water;
    const wu = easeOut(THREE.MathUtils.clamp((p - W.in[0]) / (W.in[1] - W.in[0]), 0, 1));
    const wd = easeIn(THREE.MathUtils.clamp((p - W.out[0]) / (W.out[1] - W.out[0]), 0, 1));
    const ws = wu * (1 - wd);
    const ww = Math.max(viewW, viewH * this.waterAspect) * 1.01, wh = ww / this.waterAspect;   // covers the frame
    this.water.scale.set(ww, wh, 1);
    this.water.position.set(0, -(1 - ws) * (viewH + wh) / 2 - (1 - ws) * 0.02 * viewH, this.frontOfColumn);
    this.corals.forEach((c, i) => {
      const L = c.L;
      const up = easeOut(THREE.MathUtils.clamp((p - L.in[0] - c.delay) / (L.in[1] - L.in[0]), 0, 1));
      const down = easeIn(THREE.MathUtils.clamp((p - L.out[0] - c.delay) / (L.out[1] - L.out[0]), 0, 1));
      const shown = up * (1 - down);                               // 0: below the frame, 1: in place
      const drop = (1 - shown) * (c.base + c.h + 0.08);           // hidden: its top below the bottom edge
      this.p.set((c.x - 0.5) * viewW, (c.base - drop - 0.5) * viewH, c.z);
      this.q.setFromAxisAngle(this.zAxis, c.tilt);
      this.s.set(c.w * viewH, c.h * viewH, 1);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const VERT = /* glsl */`
attribute vec4 aUV;      // where the coral sits in the texture: u0, v0, w, h
attribute vec4 aMisc;    // paleness, mirrored, seed, sway (negative: a leafy one)
uniform float uTime, uStir;
varying vec2 vUv;
varying vec4 vRect;
varying float vPale;
void main() {
  vec2 t = vec2(aMisc.y > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
  vUv = aUV.xy + t * aUV.zw;
  vRect = aUV; vPale = aMisc.x;
  vec3 p = position;
  float leafy = step(aMisc.w, 0.0);                                  // leafy ones: more, and more when scrolling
  float amt = abs(aMisc.w) * mix(1.0, 1.0 + uStir * ${REEF.stir.toFixed(1)}, leafy);
  float sway = sin(uTime * 0.7 + aMisc.z * 6.2831 + uv.y * 1.6)
             + leafy * 0.45 * sin(uTime * 2.3 + aMisc.z * 13.0 + uv.y * 5.0);                 // and a wobble
  p.x += sway * amt * uv.y * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`;

const DEPTH_FRAG = /* glsl */`
uniform sampler2D uTex;
varying vec2 vUv;
void main() { if (texture2D(uTex, vUv).a < 0.6) discard; gl_FragColor = vec4(0.0); }`;

const FRAG = /* glsl */`
uniform sampler2D uTex;
uniform vec3 uWater;
varying vec2 vUv;
varying vec4 vRect;
varying float vPale;
void main() {
  vec4 c = texture2D(uTex, vUv);                               // the coral, with its own soft shadow
  if (c.a <= 0.003) discard;
  gl_FragColor = vec4(mix(c.rgb, uWater, vPale), c.a);
}`;
