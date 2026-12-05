// The reef: the composition of art/COMPOSITE.psd (exported by tools/export_psd.py into data/reef-psd/:
// its painted background, then its corals, back to front, each where it sits in the picture).
// The same class draws the trees (TREES.psd → data/trees-psd/): barks instead of corals, no fish, its own
// timing (TREES below), and the barks drift a little sideways, the front ones more, as you scroll.
//
// As you scroll:
//   0. while the school of fish crowds the frame (main.js: the school phase), the background grows in behind
//      the near fish, from left to right in their wake, through the bold reaction–diffusion pattern
//      (data/rd_reveal.webp: the column's own labyrinth over broad soft patches), and hides the column; so
//      when the fish have passed, the reef's water is there (REEF.underSchool);
//   1. the corals slide up from below, over it, front to back: the nearest first, then each layer behind
//      them, rising behind the ones already there, until the picture is whole (REEF.frontFirst);
//   2. (a reef without the school, as the trees: the background grows in here, behind the first ones, and
//      the first corals (reef.json: first) rise before it, the rest after, back to front);
//   4. one fish swims across, weaving between the layers of coral: it passes behind some and in front of
//      others, changing its place in the stack only where nothing it would pass through is in the way;
//   5. then all of it in reverse, back to the column.
// Everything is drawn in order, back to front, like the layers of the picture (no layer cuts into another),
// over the column. The picture is fitted to cover the frame. The leafy corals (reef.json: leafy) sway, and
// more while you scroll.

import * as THREE from 'three';
import { School } from './school.js';

export const REEF = {
  underSchool: [0.487, 0.673], // the background grows in behind the school (part of the school phase), when
                             // its near fish cover the frame; null: in the reef phase instead (background)
  sweep: 0.62,               // … from left to right, in the school's wake (0: all over at once, as the pattern)
  frontFirst: [0.0, 0.3],    // the corals slide up front to back, one after another, over this (null: first,
  frontStagger: 0.7,         //   then rest, below, back to front); 0.7: each starts well after the one in front
  first: [0.0, 0.14],        // the first corals slide up (each a little after the one behind it)
  background: [0.05, 0.24],  // the background grows in (when it is not already there: underSchool null)
  rest: [0.11, 0.27],        // the rest of the corals
  fish: [0.24, 0.66],        // the fish swims across
  // going back: the same, in reverse, over these
  restOut: [0.7, 0.82], backgroundOut: [0.78, 0.93], firstOut: [0.86, 0.99],
  stagger: 0.5,              // how much the corals of a group start apart (0: together, 1: one after another)
  sway: 0.006, leafSway: 0.035, stir: 3,   // sway at the top, × the coral's width; scrolling makes the leafy ones sway up to stir × more
  fishSize: 0.4,             // the fish's width, × the picture's width
  fishWeave: 1.6,            // how many times it goes behind and in front across the picture
  drift: 0,                  // sideways drift of the front layer across the phase, × the picture's width
  enter: 'slide',            // the pieces slide up from below ('pop': they pop up where they stand)
  backgroundIn: 'rd',        // the background grows in through the reaction–diffusion pattern ('slide': slides up)
  maskTiles: 1.0,            // the pattern's tiles across the picture: fewer = bolder blobs
};

// the trees: no fish; the barks pop up one by one, back to front, while the green background grows in
// through the reaction–diffusion pattern (data/rd_reveal.webp, as the reef's background); going back,
// the front barks shrink away first and the green dissolves the same way
export const TREES = {
  first: [0.0, 0.23],        // the first barks pop up, one after another
  background: [0.07, 0.39],  // the background grows in behind them
  rest: [0.17, 0.55],        // the rest of the barks; then the forest stands until the moths come
  // they do not go by themselves: the moths' swarm covers them and takes them away (main.js, moths.js)
  restOut: [2, 3], backgroundOut: [2, 3], firstOut: [2, 3],
  stagger: 0.8,              // 0.8: one after another, just overlapping
  sway: 0, leafSway: 0.02,   // the trunks stand still; the saplings (trees.json: leafy) sway a little
  drift: 0.05,               // the barks slide sideways as you scroll, the front ones most (0: still)
  enter: 'pop',
  pop: 0.8,                  // how springy a bark is as it pops up: 0.8 overshoots by 2.4% (1.7: 10%; 0: none)
  backgroundIn: 'rd',
  maskTiles: 1.0,            // the pattern's tiles across the picture: fewer = bolder blobs
};

const easeOut = (t) => 1 - (1 - t) ** 3, easeIn = (t) => t * t * t;
const smooth = (t) => t * t * (3 - 2 * t);
const backOut = (t, c) => 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;   // overshoots, then settles at 1
const backIn = (t, c) => (c + 1) * t ** 3 - c * t * t;                     // dips below 0 first
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const MASK_W = 300, MASK_H = 200;   // each layer's shape, at a tenth, for the fish to find its way

const VERT = /* glsl */`
uniform float uTime, uStir, uSway, uLeafy;
uniform float uSeed;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float amt = uSway * mix(1.0, 1.0 + uStir * ${REEF.stir.toFixed(1)}, uLeafy);
  float sway = sin(uTime * 0.7 + uSeed * 6.2831 + uv.y * 1.6) + uLeafy * 0.45 * sin(uTime * 2.3 + uSeed * 13.0 + uv.y * 5.0);
  p.x += sway * amt * uv.y * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */`
uniform sampler2D uTex, uMask;
uniform float uReveal;     // below 0: no pattern; else the pattern's threshold, 1 (nothing) … -0.05 (all)
uniform float uSweep;      // how much the reveal goes from left to right across the frame (0: not at all)
uniform vec2 uMaskRep, uFrame;   // uFrame: the frame's left edge and width, in the picture's u
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uTex, vUv);
  if (uReveal > -0.5) {                                                        // as the site's reveal
    float f = mix(texture2D(uMask, vUv * uMaskRep).r, 1.0 - clamp((vUv.x - uFrame.x) / uFrame.y, 0.0, 1.0), uSweep);
    c.a *= clamp(30.0 * (f - uReveal), 0.0, 1.0);
  }
  if (c.a < 0.004) discard;
  gl_FragColor = c;
}`;

export class Reef {
  // spec: data/reef-psd/reef.json; textures: { background, layers: [...] } (in spec.layers' order);
  // fish: { body, fin, rig } (data/fish), or null for none; timing: REEF, TREES or the like
  constructor(frame, centreY, spec, textures, fish, timing = REEF) {
    this.spec = spec;
    const T = this.T = timing;
    const [DW, DH] = spec.doc;
    this.aspect = DW / DH;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    const card = (tex, order, opts = {}) => {
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 8), new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uTex: { value: tex }, uTime: { value: 0 }, uStir: { value: 0 }, uSway: { value: opts.sway ?? 0 },
                    uLeafy: { value: opts.leafy ? 1 : 0 }, uSeed: { value: Math.random() },
                    uMask: { value: textures.mask ?? null }, uReveal: { value: -1 }, uSweep: { value: 0 },
                    uFrame: { value: new THREE.Vector2(0, 1) },
                    uMaskRep: { value: new THREE.Vector2(T.maskTiles ?? 1, (T.maskTiles ?? 1) / this.aspect) } },
      }));
      m.renderOrder = order; m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.background = card(textures.background, 100);
    this.layers = spec.layers.map((L, i) => ({
      ...L, index: i,
      mesh: card(textures.layers[i], 102 + i * 2, { sway: L.leafy ? T.leafSway : T.sway, leafy: L.leafy }),
    }));
    const firsts = this.layers.filter((L) => L.first), rest = this.layers.filter((L) => !L.first);
    firsts.forEach((L, k) => { L.group = 'first'; L.k = k / Math.max(1, firsts.length - 1); });
    rest.forEach((L, k) => { L.group = 'rest'; L.k = k / Math.max(1, rest.length - 1); });

    // each layer's shape, small, for the fish to find its way between them
    this.masks = this.layers.map((L) => {
      const cv = document.createElement('canvas'); cv.width = MASK_W; cv.height = MASK_H;
      const g = cv.getContext('2d'), [x0, y0, x1, y1] = L.bbox, img = textures.layers[L.index].image;
      g.drawImage(img, x0 / DW * MASK_W, y0 / DH * MASK_H, (x1 - x0) / DW * MASK_W, (y1 - y0) / DH * MASK_H);
      const d = g.getImageData(0, 0, MASK_W, MASK_H).data, m = new Uint8Array(MASK_W * MASK_H);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 40 ? 1 : 0;
      return m;
    });
    this.W = 1; this.H = 1;

    this.fish = null;
    if (!fish) return;
    // the one fish
    this.fish = new School(frame, centreY, fish.body, fish.fin, fish.rig,
      [{ n: 1, size: 1, band: 1, pale: 0, behind: false, from: 0, to: 1 }]);
    this.fish.material.depthTest = false;
    this.fish.material.uniforms.uShadow.value = 0;      // (the school's shadow is for fish over fish)
    const aVar = this.fish.mesh.geometry.attributes.aVar; aVar.setX(0, 0); aVar.setW(0, 0); aVar.needsUpdate = true;
    this.fish.group.position.set(0, 0, 0); this.fish.group.quaternion.identity();
    this.group.add(this.fish.group);
    this.slot = Math.round(this.layers.length / 2);   // the fish swims just in front of this many layers
  }

  // where layer L is drawn now (the picture covers the frame), and how far it has risen (0: below the frame)
  place(mesh, bbox, shown, W, H) {
    const [DW, DH] = this.spec.doc, [x0, y0, x1, y1] = bbox;
    const w = (x1 - x0) / DW * W, h = (y1 - y0) / DH * H;
    const cx = ((x0 + x1) / 2 / DW - 0.5) * W, cy = (0.5 - (y0 + y1) / 2 / DH) * H;
    const top = cy + h / 2, drop = (1 - shown) * (top + H / 2 + 0.02 * H);   // hidden: its top below the frame
    mesh.scale.set(w, h, 1);
    mesh.position.set(cx, cy - drop, 0);
    mesh.visible = shown > 0;
  }

  // a piece popping up where it stands: scaled k (0 … 1, a little over while it settles) from its foot
  pop(mesh, bbox, k, W, H) {
    this.place(mesh, bbox, 1, W, H);
    const h = mesh.scale.y, foot = mesh.position.y - h / 2;
    mesh.scale.multiplyScalar(Math.max(0, k));
    mesh.position.y = foot + mesh.scale.y / 2;
    mesh.visible = k > 0.002;
  }

  // does the fish, over the picture's cells it covers, touch any of layers a … b?
  blocked(fx, fy, fw, fh, a, b) {
    const i0 = Math.max(0, Math.floor((fx - fw / 2) * MASK_W)), i1 = Math.min(MASK_W - 1, Math.ceil((fx + fw / 2) * MASK_W));
    const j0 = Math.max(0, Math.floor((fy - fh / 2) * MASK_H)), j1 = Math.min(MASK_H - 1, Math.ceil((fy + fh / 2) * MASK_H));
    for (let L = a; L <= b; L++) {
      const m = this.masks[L];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (m[j * MASK_W + i]) return true;
    }
    return false;
  }

  // the background alone, growing in behind the school's near fish (k: 0 … 1), drawn before them and setting
  // the depth there, so the fish behind the column are hidden by it and the near ones pass in front
  underSchool(k, W, H, viewW) {
    const bg = this.background, m = bg.material;
    this.place(bg, [0, 0, ...this.spec.doc], 1, W, H);
    bg.visible = k > 0; bg.renderOrder = 15;                     // before the school (renderOrder 20)
    m.depthTest = true; m.depthFunc = THREE.AlwaysDepth; m.depthWrite = true;
    m.uniforms.uReveal.value = 1 - 1.05 * k; m.uniforms.uSweep.value = this.T.sweep ?? 0;
    m.uniforms.uFrame.value.set(0.5 - viewW / W / 2, viewW / W);
    for (const L of this.layers) L.mesh.visible = false;
    if (this.fish) this.fish.mesh.visible = false;
  }

  // p: the reef phase's progress, 0 … 1 (below 0: not shown); stir: 0 … 1, how fast the visitor scrolls;
  // school: the school phase's progress (below 0: not in it), for the background that grows in behind it
  update({ p, time, viewW, viewH, stir = 0, clock = time, school = -1 }) {
    const T = this.T, U = T.underSchool;
    const W = Math.max(viewW, viewH * this.aspect), H = W / this.aspect;          // the picture covers the frame
    this.W = W; this.H = H;
    const pre = !!U && school >= U[0] && school <= 1 && !(p >= 0 && p <= 1);   // (a boolean: three draws unless visible === false)
    const on = (p >= 0 && p <= 1) || pre;
    this.group.visible = on;
    if (!on) return;
    if (pre) { this.underSchool(clamp01((school - U[0]) / (U[1] - U[0])), W, H, viewW); return; }
    { const m = this.background.material; this.background.renderOrder = 100;
      m.depthTest = false; m.depthFunc = THREE.LessEqualDepth; m.depthWrite = false; m.uniforms.uSweep.value = 0; }
    const span = (a, t0, t1) => clamp01((p - t0) / (t1 - t0));
    const rise = (r, k, stagger = T.stagger) => { // a group's window, each member starting a little after the last
      const len = (r[1] - r[0]) * (1 - stagger), start = r[0] + (r[1] - r[0] - len) * k;
      return [start, start + len];
    };
    const shownOf = (inR, outR, k, kOut, inStagger) => {
      const a = rise(inR, k, inStagger), b = rise(outR, kOut);
      return easeOut(span(0, a[0], a[1])) * (1 - easeIn(span(0, b[0], b[1])));
    };
    const popOf = (inR, outR, k, kOut) => {       // 0 … 1, overshooting as it arrives, swelling a touch as it goes
      const a = span(0, ...rise(inR, k)), b = span(0, ...rise(outR, kOut));
      return (a >= 1 ? 1 : backOut(a, T.pop ?? 1.7) * (a > 0)) * (b <= 0 ? 1 : 1 - backIn(b, T.pop ?? 1.7));
    };
    const doc = [0, 0, ...this.spec.doc];
    if (T.backgroundIn === 'rd') {
      const e = (U ? 1 : smooth(span(0, ...T.background))) * (1 - smooth(span(0, ...T.backgroundOut)));
      this.place(this.background, doc, 1, W, H);
      this.background.visible = e > 0;
      this.background.material.uniforms.uReveal.value = 1 - 1.05 * e;
    } else this.place(this.background, doc, shownOf(T.background, T.backgroundOut, 0, 0), W, H);
    const n = this.layers.length;
    for (const L of this.layers) {
      const inR = L.group === 'first' ? T.first : T.rest, outR = L.group === 'first' ? T.firstOut : T.restOut;
      if (T.enter === 'pop') this.pop(L.mesh, L.bbox, popOf(inR, outR, L.k, 1 - L.k), W, H);
      else if (T.frontFirst) this.place(L.mesh, L.bbox, shownOf(T.frontFirst, outR, (n - 1 - L.index) / Math.max(1, n - 1), 1 - L.k, T.frontStagger), W, H);
      else this.place(L.mesh, L.bbox, shownOf(inR, outR, L.k, 1 - L.k), W, H);      // going back: the front ones first
      if (T.drift) L.mesh.position.x -= T.drift * W * (L.index + 1) / n * (p - 0.5);
      const u = L.mesh.material.uniforms; u.uTime.value = time; u.uStir.value = stir;
    }

    // the fish: across the picture, weaving between the layers
    if (!this.fish) return;
    const f = span(0, ...T.fish), fishOn = f > 0 && f < 1;
    this.fish.mesh.visible = fishOn;
    if (!fishOn) return;
    const fw = T.fishSize, fh = fw * this.aspect / this.fish.aspect;            // in the picture's 0 … 1
    const fx = -fw - 0.02 + f * (1 + 2 * fw + 0.04);
    const fy = 0.42 + 0.1 * Math.sin(f * Math.PI * 2.2) + 0.015 * Math.sin(clock * 0.9);
    const want = Math.round((n * 0.55) + (n * 0.4) * Math.sin(f * Math.PI * 2 * T.fishWeave));
    let tries = n;
    while (this.slot !== want && tries--) {                                         // move a step at a time,
      const next = this.slot + Math.sign(want - this.slot);                         // only through clear water
      const crossing = Math.min(this.slot, next);
      if (this.blocked(fx, fy, fw * 0.8, fh * 0.7, crossing, crossing)) break;
      this.slot = next;
    }
    this.fish.mesh.renderOrder = 101 + Math.max(0, this.slot) * 2;
    this.fish.place(0, (fx - 0.5) * W, (0.5 - fy) * H, fw * W, 0.05 * Math.sin(clock * 0.6), clock);
  }
}
