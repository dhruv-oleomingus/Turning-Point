// The passages: printed inside the column, in the gap they open as they appear (the arms on that side are
// cut away row by row). Words, timing and the risograph print are as in the first version of the piece.

import * as THREE from 'three';
import { ROW_H } from './structure.js';

export const PASSAGES = [
  { cycle: 0, from: 0.03, to: 0.5, side: 'left', text: 'Turning Point is a structure held in unsettled motion. A structure that is moving around and away from a center that can no longer claim coherence or completion on its own.' },
  { cycle: 0, from: 0.5, to: 0.97, side: 'right', text: 'This interpretation of our installation invites you to witness the seemingly solid structure rotate and slip in and out of all the patterns that mark its edifice.' },
  { cycle: 1, from: 0.06, to: 0.94, side: 'left', text: 'Moving like an Archimedean screw, you can metamorphose the form into the tendrils of corals and the whorls of a fingerprint, into vegetation patterns on landscapes and the distribution of matter in spiral galaxies, and into many other such ways of organising the universe.' },
  { cycle: 2, from: 0.06, to: 0.94, side: 'right', text: 'Here the moving and volatile structure becomes a demonstration of just how bound we are to other ways of being and other orders of time. A demonstration of how we might slip from an anthropocentric world into a space of true wonder, just by turning long enough to beyond the radius of the known.' },
];

const FADE = 0.24;
const SERIF = '"Noto Serif", Georgia, "Times New Roman", serif';
const LAYOUT = { reach: 0.9, crossM: 0.55, narrowCross: 1, marginPx: 24, padRows: 1, maxWidthPx: 640, maxFontPx: 20, minFontPx: 11, maxHeight: 0.55, lineHeight: 1.32 };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);

// which passage shows at this point of the turn, and how far it is open
export function passageAt(state) {
  if (state.phase !== 'turn') return null;
  for (const p of PASSAGES) {
    if (p.cycle !== state.cycle || state.t < p.from || state.t > p.to) continue;
    const n = (state.t - p.from) / (p.to - p.from);
    return { passage: p, reveal: smoother(clamp01(n / FADE)) * (1 - smoother(clamp01((n - (1 - FADE)) / FADE))) };
  }
  return null;
}

const VERT = /* glsl */`
varying vec2 vLocal;
void main() { vLocal = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */`
uniform sampler2D uText;
uniform vec4 uBlock;   // text block centre x, width, height (metres; centred vertically)
uniform float uOpen;   // the opening's half-height, metres
uniform vec3 uPink, uBlue, uPaper;
varying vec2 vLocal;

// Printed like a risograph: the words twice, in pink and in blue, a little out of register; each layer's
// edges spread and ragged, its solids speckled with grain; where the two overlap the inks multiply.
float rsHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rsNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rsHash(i), rsHash(i + vec2(1, 0)), f.x), mix(rsHash(i + vec2(0, 1)), rsHash(i + vec2(1, 1)), f.x), f.y);
}
float rsLayer(vec2 t, vec2 off, float seed, vec2 px) {
  vec2 q = t + off * px;
  vec2 dx = vec2(px.x * 0.9, 0.0), dy = vec2(0.0, px.y * 0.9);
  float a = texture2D(uText, q).a * 0.6
          + (texture2D(uText, q + dx).a + texture2D(uText, q - dx).a + texture2D(uText, q + dy).a + texture2D(uText, q - dy).a) * 0.1;
  vec2 g = q / px;
  float edge = rsNoise(g * 0.32 + seed) - 0.5;
  float m = smoothstep(0.38, 0.62, a + edge * 0.14);
  float grain = smoothstep(0.2, 0.8, rsNoise(g * 1.9 + seed * 3.1));
  float pin = rsHash(floor(g * 0.9) + seed) < 0.07 ? 0.45 : 1.0;
  return m * (0.62 + 0.38 * grain) * pin;
}
void main() {
  if (abs(vLocal.y) >= uOpen) discard;
  vec2 t = vec2((vLocal.x - uBlock.x) / uBlock.y, vLocal.y / uBlock.z) + 0.5;
  if (t.x < -0.02 || t.x > 1.02 || t.y < -0.02 || t.y > 1.02) discard;
  vec2 px = 1.0 / vec2(textureSize(uText, 0));
  float aP = rsLayer(t, vec2(0.9, -0.6), 1.7, px);
  float aB = rsLayer(t, vec2(-0.7, 0.5), 7.3, px);
  float al = max(aP, aB);
  if (al <= 0.003) discard;
  vec3 ink = mix(vec3(1.0), uPink, aP * 0.92) * mix(vec3(1.0), uBlue, aB * 0.88);
  gl_FragColor = vec4(clamp(uPaper * (ink - 1.0 + al) / al, 0.0, 1.0), al);
}`;

const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

export class Passages {
  canvas = document.createElement('canvas');
  layout = null; layoutKey = ''; drawn = ''; blockH = 0;

  constructor(frame, centreY, radius) {
    this.centreY = centreY; this.radius = radius;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uText: { value: this.tex }, uBlock: { value: new THREE.Vector4(0, 1, 1, 0) }, uOpen: { value: 0 },
        uPink: { value: rgb('#ff48b0') }, uBlue: { value: rgb('#0078bf') }, uPaper: { value: rgb('#fbfaf6') },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), this.material);
    this.mesh.position.copy(frame.point(0, centreY, 11));
    frame.orient(this.mesh);
    this.mesh.renderOrder = 5;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    document.fonts?.load(`italic 400 30px ${SERIF}`).then(() => { this.drawn = ''; }, () => {});
  }

  relayout(view, w, h) {
    const key = [view.height.toFixed(3), w, h, devicePixelRatio].join();
    if (key === this.layoutKey) return;
    this.layoutKey = key; this.drawn = '';
    const pxPerM = h / view.height, halfW = view.height * (w / h) / 2;
    const outer = Math.min(this.radius * LAYOUT.reach, halfW - LAYOUT.marginPx / pxPerM);
    const upright = w / h < 1;
    const inner = upright ? outer : LAYOUT.crossM;
    const blockW = Math.min((outer + inner) * pxPerM, LAYOUT.maxWidthPx);
    const cross = upright ? this.radius * LAYOUT.narrowCross + 0.5 : inner + 0.12;
    this.layout = { pxPerM, blockW, inner, outer, cross };
  }

  wrap(ctx, text, width) {
    const lines = []; let line = '';
    for (const word of text.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(t).width > width) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  draw(p, h) {
    const L = this.layout, ctx = this.canvas.getContext('2d');
    let size = LAYOUT.maxFontPx, lines = [];
    for (; size >= LAYOUT.minFontPx; --size) {
      ctx.font = `italic 400 ${size}px ${SERIF}`;
      lines = this.wrap(ctx, p.text, L.blockW);
      if (lines.length * size * LAYOUT.lineHeight <= h * LAYOUT.maxHeight) break;
    }
    size = Math.max(size, LAYOUT.minFontPx);
    const lh = Math.round(size * LAYOUT.lineHeight), H = lines.length * lh + Math.round(size * 0.35);
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.ceil(L.blockW * dpr); this.canvas.height = Math.ceil(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.blockW, H);
    ctx.font = `italic 400 ${size}px ${SERIF}`;
    ctx.fillStyle = '#fff';
    const left = p.side === 'left';
    ctx.textAlign = left ? 'left' : 'right';
    ctx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => ctx.fillText(l, left ? 0 : L.blockW, size * 0.98 + i * lh));
    this.tex.dispose(); this.tex.needsUpdate = true;
    this.blockH = H / L.pxPerM;
    const wM = L.blockW / L.pxPerM, sgn = left ? -1 : 1;
    this.material.uniforms.uBlock.value.set(sgn * (L.outer - wM / 2), wM, this.blockH, 0);
  }

  // returns the gap the column must open for the passage
  update(state, view, w, h) {
    this.relayout(view, w, h);
    const at = passageAt(state), gap = { centreY: this.centreY, halfH: 0, side: 1, cross: 0 };
    if (!at || at.reveal <= 0.001) { this.mesh.visible = false; return gap; }
    const key = PASSAGES.indexOf(at.passage) + '|' + this.layoutKey;
    if (key !== this.drawn) { this.draw(at.passage, h); this.drawn = key; }
    const rows = Math.ceil(this.blockH / ROW_H + 2 * LAYOUT.padRows);
    const open = at.reveal * (rows * ROW_H) / 2;
    this.material.uniforms.uOpen.value = open;
    this.mesh.visible = true;
    return { centreY: this.centreY, halfH: open, side: at.passage.side === 'left' ? -1 : 1, cross: this.layout.cross };
  }
}
