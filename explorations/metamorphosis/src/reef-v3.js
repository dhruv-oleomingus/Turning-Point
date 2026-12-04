// The reef: the corals of art/CORALS_PARTS.png (cut out and packed into data/coral/corals.webp by
// tools/make_corals.py), set out in layers that slide up from below the frame one after another as the
// column turns, until they cover it in a profusion of colour; then slide back down, nearest first.
//
// The far layers stand behind the column (glimpsed between its arms) and fade a little into the water;
// the near ones stand in front of it. Each coral is a card cut from the one texture (one draw call), set
// on its base, sometimes mirrored, swaying a little, and casting a soft shadow on what is behind it.
// Every coral starts and ends below the frame, so none appears or vanishes in view.
// (Earlier versions, drawn in code: reef-v1.js, reef-v2.js.)

import * as THREE from 'three';

export const REEF = {
  layers: [            // far → near.  base: where a coral's foot stands (× frame height, 0 = bottom edge);
                       // height: × frame height (low mounds: half); tall: share of upright corals;
                       // in, out: the part of the phase in which the layer slides up, and back down
    { n: 10, base: [0.3, 0.55],   height: [0.45, 0.65], tall: 0.8,  behind: true,  pale: 0.32, in: [0.0, 0.2],   out: [0.78, 0.96] },
    { n: 9,  base: [0.12, 0.3],   height: [0.45, 0.62], tall: 0.7,  behind: true,  pale: 0.16, in: [0.06, 0.26], out: [0.72, 0.9] },
    { n: 9,  base: [0.28, 0.5],   height: [0.42, 0.6],  tall: 0.8,  behind: false, pale: 0.0,  in: [0.12, 0.32], out: [0.66, 0.84] },
    { n: 9,  base: [0.08, 0.22],  height: [0.42, 0.6],  tall: 0.7,  behind: false, pale: 0.0,  in: [0.18, 0.38], out: [0.6, 0.78] },
    { n: 8,  base: [-0.08, 0.04], height: [0.36, 0.5],  tall: 0.35, behind: false, pale: 0.0,  in: [0.24, 0.44], out: [0.54, 0.72] },
  ],
  stagger: 0.03,       // corals of a layer start up to this much apart (phase progress)
  sway: 0.03,          // sway at the top, × the coral's width
  tilt: 0.07,          // radians, at most
  shadow: 0.28,
  water: '#e4efe9',    // what the far layers fade into
};

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const between = (R, [a, b]) => a + (b - a) * R();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const easeOut = (t) => 1 - (1 - t) ** 3, easeIn = (t) => t * t * t;

export class Reef {
  // texture: data/coral/corals.webp; parts: data/coral/corals.json's parts; behind: depth behind the column
  constructor(frame, centreY, texture, parts, behind) {
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = 4;
    const R = rng(20261207);
    const tall = parts.filter((p) => p.tall), low = parts.filter((p) => !p.tall);
    this.corals = [];
    REEF.layers.forEach((L, li) => {
      const xs = [...Array(L.n).keys()].map((i) => (i + 0.15 + R() * 0.7) / L.n * 1.16 - 0.08);
      let last = null;
      for (let i = 0; i < L.n; i++) {
        let part;
        do { const set = R() < L.tall ? tall : low; part = set[Math.floor(R() * set.length)]; } while (part === last && parts.length > 1);
        last = part;
        const h = between(R, L.height) * (part.tall ? 1 : 0.55);
        this.corals.push({
          L, part, x: xs[i], base: between(R, L.base), h, w: h * part.aspect,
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
      aMisc.set([c.L.pale, c.flip ? 1 : 0, c.seed, REEF.sway], i * 4);
    });
    geo.setAttribute('aUV', new THREE.InstancedBufferAttribute(aUV, 4));
    geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(aMisc, 4));
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: true, depthWrite: false,
      uniforms: {
        uTex: { value: texture }, uTime: { value: 0 }, uShadow: { value: REEF.shadow },
        uWater: { value: new THREE.Vector3(...rgb(REEF.water)) },
      },
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    this.group.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
    this.zAxis = new THREE.Vector3(0, 0, 1);
  }

  // p: the reef phase's progress, 0 … 1 (below 0: not shown)
  update({ p, time, viewW, viewH }) {
    this.mesh.visible = p >= 0 && p <= 1;
    this.material.uniforms.uTime.value = time;
    if (!this.mesh.visible) return;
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
attribute vec4 aMisc;    // paleness, mirrored, seed, sway
uniform float uTime;
varying vec2 vUv;
varying vec4 vRect;
varying float vPale;
void main() {
  vec2 t = vec2(aMisc.y > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
  vUv = aUV.xy + t * aUV.zw;
  vRect = aUV; vPale = aMisc.x;
  vec3 p = position;
  p.x += sin(uTime * 0.7 + aMisc.z * 6.2831 + uv.y * 1.6) * aMisc.w * uv.y * uv.y;   // the top sways
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uTex;
uniform float uShadow;
uniform vec3 uWater;
varying vec2 vUv;
varying vec4 vRect;
varying float vPale;
void main() {
  vec4 c = texture2D(uTex, vUv);
  // its own soft shadow, down and to the right, onto what is behind (kept inside its own picture)
  vec2 su = clamp(vUv - vec2(0.012, -0.018) * vRect.zw / max(vRect.z, vRect.w), vRect.xy, vRect.xy + vRect.zw);
  float sh = texture2D(uTex, su, 3.0).a * uShadow * (1.0 - vPale);
  float a = c.a + sh * (1.0 - c.a);
  if (a <= 0.003) discard;
  vec3 col = c.rgb * c.a / a;
  col = mix(col, uWater, vPale * c.a);
  gl_FragColor = vec4(col, a);
}`;
