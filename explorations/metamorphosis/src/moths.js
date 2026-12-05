// The moths: after the trees have grown in, one moth flies up across the forest from the bottom of the frame
// to the top; then a swarm follows, flying upwards until it covers the frame, and when it has passed the
// trees are gone and the column is there again.
//
// Each moth is one instance of a single draw call, built from the parts of one of the designs (the pink moth
// and the coral-red one, both on art/MOTHS_PARTS.png; packed by tools/make_moth.py into data/moth/:
// moths.webp and moths.json, where each part sits on its moth). The
// swarm mixes the designs (each instance draws only its own design's parts, so near and far still overlap
// in order). The
// shader flaps the wings: on each beat the forewings swing back and in about where they join the body, over
// the hindwings and the thorax, a little narrower, and out again; the hindwings follow, less and a moment
// later; each moth beats
// at its own speed, which drifts, and to its own depth, so the swarm never flaps in step. Like the
// fish: layers far → near, the far ones smaller and slower, the near ones large (parallax); every moth
// enters below the frame and leaves above it, so none appears or vanishes in view.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MOTHS = {
  solo: [0.0, 0.34],    // the one moth crosses (part of the moths phase)
  soloSize: 0.66,       // its width, × the frame's shorter side
  soloBehind: 5,        // it flies behind this many of the trees' front layers (in front of the rest)
  layers: [             // far → near. n: moths; size: width, × the frame's shorter side; band: swarm depth,
                        // × the shorter side; from, to: the part of the phase in which it crosses. Every
                        // layer's thickest part passes the middle of the frame at the same moment, swap
    { n: 40, size: 0.25, band: 3.2, pale: 0.14, from: 0.2,  to: 1.0 },
    { n: 34, size: 0.37, band: 3.5, pale: 0.07, from: 0.23, to: 0.97 },
    { n: 32, size: 0.55, band: 3.8, pale: 0.0,  from: 0.26, to: 0.94 },
    { n: 24, size: 0.8,  band: 4.1, pale: 0.0,  from: 0.29, to: 0.91 },
    { n: 12, size: 1.18, band: 4.4, pale: 0.0,  from: 0.32, to: 0.88 },
  ],
  swap: 0.6,            // when the swarm covers the frame: the trees are taken away under it
  margin: 0.4,          // moths start and end this far (× the shorter side) beyond the frame
  hues: [0, 0, 0, 0, 0, 0, 0.04, -0.04, 0.08, -0.08],   // hue turns: most as painted, a few a little shifted
  designs: [0.5, 0.5],  // how much of the swarm is each design (moths.json order: pink, coral)
  soloDesign: 0,        // the one moth's design
  flap: [0.7, 1.2],     // wing beats a second (each moth somewhere between)
  flapDrift: 0.22,      // each moth's beat speeds up and slows down by up to this share, in its own time
  sweep: 0.55,          // each beat the forewings swing back and in by this much (radians), over the hindwings
                        // and the thorax, and out again; the hindwings follow less
  tuck: 0.035,          // and in towards the body by this much (× the moth's width)
  closed: 0.8,          // how narrow a wing looks as it swings in (1: not at all)
  depth: [0.65, 1.0],   // how deep each moth's beat is, × the swing above (each somewhere between)
  pale: '#fbfaf6',      // what the far moths fade towards
};

const VERT = /* glsl */`
attribute vec4 aWing;     // side (-1 left, 0 not a wing, 1 right), hinge x, 1 for a hindwing, hinge y
attribute float aSet;     // which design this part belongs to
attribute float aDesign;  // which design this moth is
attribute vec4 aVar;      // hue (turns), phase, beats a second, paleness
attribute vec3 aBeat;     // depth of the beat, how fast its speed drifts, how much
uniform float uClock, uClosed, uSweep, uTuck;
varying vec2 vUv;
varying vec4 vVar;
void main() {
  vUv = uv; vVar = aVar;
  if (abs(aSet - aDesign) > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // another design's part: not drawn
  vec3 p = position;
  // the beat: its own speed, which drifts (the phase of a slow wave added in, so it never jumps)
  float ph = (uClock * aVar.z + aVar.y) * 6.2831
           + aBeat.z * aVar.z / aBeat.y * 6.2831 * sin(uClock * aBeat.y + aVar.y * 17.0) - aWing.z * 0.5;
  if (abs(aWing.x) > 0.5) {
    float open = 0.5 + 0.5 * cos(ph);
    float close = (1.0 - open * open * (3.0 - 2.0 * open)) * aBeat.x;     // 0: spread … 1: swung in
    p.x = aWing.y + (p.x - aWing.y) * mix(1.0, uClosed, close);           // a little narrower as it swings
    float a = -aWing.x * uSweep * close * mix(1.0, 0.45, aWing.z);        // back and in, about its hinge
    vec2 h = vec2(aWing.y, aWing.w), d = p.xy - h;
    p.xy = h + vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
    p.x -= aWing.x * uTuck * close;                                        // over the thorax
  }
  p.y += 0.004 * aBeat.x * sin(ph);                             // the body rides the beats
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uMap;
uniform vec3 uPale;
varying vec2 vUv;
varying vec4 vVar;
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.01) discard;
  c.rgb = mix(hueTurn(c.rgb, vVar.x * 6.2831), uPale, vVar.w);
  gl_FragColor = c;
}`;

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

export class Moths {
  // texture: data/moth/moths(-lo).webp; spec: data/moth/moths.json
  constructor(frame, centreY, texture, spec) {
    texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 4;
    this.heights = spec.designs.map((d) => d.height);

    // one moth of each design: a card per part, back to front (the order of moths.json), in the moth's frame
    // (width 1); every instance carries all of them and draws only its own design's
    const cards = spec.designs.flatMap((D, set) => D.parts.map((P, i) => {
      const [x0, y0, x1, y1] = P.box, [u0, v0, u1, v1] = P.uv;
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, i * 1e-4);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
      const w = new Float32Array(uv.count * 4);
      for (let k = 0; k < uv.count; k++) w.set([P.wing ?? 0, P.hinge ?? 0, P.name.startsWith('hind') ? 1 : 0, P.hingeY ?? 0], k * 4);
      g.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 4));
      g.setAttribute('aSet', new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(set), 1));
      return g;
    }));
    const geo = mergeGeometries(cards);
    const pick = (r) => { let a = 0, k = 0; const sum = MOTHS.designs.reduce((x, y) => x + y, 0);
      for (; k < spec.designs.length - 1; k++) { a += (MOTHS.designs[k] ?? 0) / sum; if (r < a) break; } return k; };

    // the swarm (far first), then the one moth (drawn last, in front)
    const R = rng(20261205), moths = [];
    MOTHS.layers.forEach((L, layer) => {
      const xs = [...Array(L.n).keys()].map((i) => (i + 0.15 + R() * 0.7) / L.n);
      for (let i = 0; i < L.n; i++) {
        const peak = (R() + R() + R()) / 3;              // dense in the middle of the swarm, sparse at its ends
        moths.push({
          L, solo: false,
          v: (0.12 + 0.76 * peak + (R() - 0.5) * 0.24) * L.band,
          x: xs.splice(Math.floor(R() * xs.length), 1)[0] * 1.16 - 0.08,
          size: L.size * (0.85 + R() * 0.3),
          hue: MOTHS.hues[Math.floor(R() * MOTHS.hues.length)] + (R() - 0.5) * 0.03,
          phase: R(), beats: MOTHS.flap[0] + R() * (MOTHS.flap[1] - MOTHS.flap[0]),
          wob: R() * 6.28, order: layer + R() * 0.6, design: pick(R()),
        });
      }
    });
    moths.sort((a, b) => a.order - b.order);
    moths.push({ solo: true, size: MOTHS.soloSize, hue: 0, phase: 0, beats: 0.9, wob: 0, L: { pale: 0 }, design: Math.min(MOTHS.soloDesign, spec.designs.length - 1) });
    this.moths = moths;

    const n = moths.length, aVar = new Float32Array(n * 4), aBeat = new Float32Array(n * 3), aDesign = new Float32Array(n);
    moths.forEach((m, i) => {
      aDesign[i] = m.design;
      aVar.set([m.hue, m.phase, m.beats, m.L.pale], i * 4);
      aBeat.set([MOTHS.depth[0] + R() * (MOTHS.depth[1] - MOTHS.depth[0]), 0.25 + R() * 0.5, MOTHS.flapDrift * (0.4 + R() * 0.6)], i * 3);
    });
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(aVar, 4));
    geo.setAttribute('aDesign', new THREE.InstancedBufferAttribute(aDesign, 1));
    geo.setAttribute('aBeat', new THREE.InstancedBufferAttribute(aBeat, 3));

    const pale = new THREE.Color(MOTHS.pale);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uMap: { value: texture }, uClock: { value: 0 }, uClosed: { value: MOTHS.closed }, uSweep: { value: MOTHS.sweep }, uTuck: { value: MOTHS.tuck },
                  uPale: { value: new THREE.Vector3(pale.r, pale.g, pale.b) } },
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 200;                         // over the trees and the column
    // the one moth also on its own, so it can be drawn between the trees' layers (its instance in the swarm
    // mesh stays hidden)
    const one = geo.clone(), last = n - 1;
    for (const [name, size] of [['aVar', 4], ['aDesign', 1], ['aBeat', 3]])
      one.setAttribute(name, new THREE.InstancedBufferAttribute(geo.attributes[name].array.slice(last * size, last * size + size), size));
    this.soloMesh = new THREE.InstancedMesh(one, this.material, 1);
    this.soloMesh.frustumCulled = false; this.soloMesh.renderOrder = 200;
    this.group = new THREE.Group();
    this.group.position.copy(frame.point(0, centreY, 16));
    frame.orient(this.group);
    this.group.add(this.mesh, this.soloMesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
    this.z = new THREE.Vector3(0, 0, 1);
    this.hide = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  // p: the moths phase's progress, 0 … 1 (below 0: not shown); clock: seconds; trees: the forest (reef.js),
  // for the first moth to come out from between its trees
  update({ p, clock, viewW, viewH, trees = null }) {
    this.material.uniforms.uClock.value = clock;
    this.mesh.visible = this.soloMesh.visible = p >= 0 && p <= 1;
    if (!this.mesh.visible) return;
    const base = Math.min(viewW, viewH), M = MOTHS.margin * base;
    this.moths.forEach((m, i) => {
      const size = m.size * base, h = size * this.heights[m.design];
      let x, y, tilt;
      if (m.solo) { this.mesh.setMatrixAt(i, this.hide); this.updateSolo(m, p, clock, viewW, viewH, base, trees); return; }
      {
        const t = THREE.MathUtils.clamp((p - m.L.from) / (m.L.to - m.L.from), 0, 1);   // 0, 1: beyond the edges
        const band = m.L.band * base;
        y = -viewH / 2 - M - band + m.v * base + t * (viewH + band + 2 * M) + 0.02 * base * Math.sin(clock * 1.3 + m.wob);
        x = (m.x - 0.5) * viewW + 0.03 * base * Math.sin(clock * 0.8 + m.wob * 1.7);
        tilt = 0.14 * Math.sin(clock * 0.9 + m.wob);
      }
      this.p.set(x, y, 0);
      this.q.setFromAxisAngle(this.z, tilt);
      this.s.set(size, size, 1);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  // the first moth: up across the frame from below, weaving a little, among the trees: behind the front ones
  updateSolo(m, p, clock, viewW, viewH, base, trees) {
    const t = THREE.MathUtils.clamp((p - MOTHS.solo[0]) / (MOTHS.solo[1] - MOTHS.solo[0]), 0, 1);
    if (t <= 0 || t >= 1) { this.soloMesh.setMatrixAt(0, this.hide); this.soloMesh.instanceMatrix.needsUpdate = true; return; }
    const M = MOTHS.margin * base, size = m.size * base, h = size * this.heights[m.design];
    const y = -viewH / 2 - h / 2 - M * 0.2 + t * (viewH + h + M * 0.4);
    const x = 0.16 * viewW * Math.sin(t * Math.PI * 1.6 + 0.4) + 0.01 * viewW * Math.sin(clock * 3.1);
    const tilt = -0.35 * Math.cos(t * Math.PI * 1.6 + 0.4);                  // leaning into its weave
    // between the trees' layers: in front of all but the front soloBehind of them (renderOrder as reef.js)
    this.soloMesh.renderOrder = trees ? 101 + 2 * Math.max(0, trees.layers.length - MOTHS.soloBehind) : 200;
    this.p.set(x, y, 0); this.q.setFromAxisAngle(this.z, tilt); this.s.set(size, size, 1);
    this.soloMesh.setMatrixAt(0, this.m.compose(this.p, this.q, this.s));
    this.soloMesh.instanceMatrix.needsUpdate = true;
  }
}
