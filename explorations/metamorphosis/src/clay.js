// The column's arms, as clay. Every arm in the model is a plain box (2.26 × 0.3 × 0.4 m); this remakes one
// as if moulded by hand: rounded edges (rounder in some places than others), faces that bulge a little,
// broad lumps, a few thumb presses, an outline that wavers, and the whole arm a little bent, tapered,
// twisted, its tip slumping. Each arm of the column gets its own (from its seed). The paint keeps exactly
// its place on every face (the box's UVs, carried over the new surface), so the atlases need no change.
//
// CLAY is the look. SHAPE scales all the unevenness at once (1: as first tried; 0.75 now) without
// touching the roundness of the edges.

import * as THREE from 'three';

export const CLAY = {
  radius: 0.065,      // how round the edges are, in m (the arm is 0.3 tall, 0.4 deep)
  shape: 0.25,        // all the unevenness below, scaled together
  radiusVary: 0.35,   // the roundness changes along the arm by up to this share
  pillow: 0.028,      // how far the middle of each face bulges out, in m
  lumps: 0.014,       // broad lumps over the surface, in m
  lumpSize: 0.4,      // their size, in m
  thumbs: 7,          // thumb presses on each arm
  thumbDepth: 0.011,  // how deep, in m
  thumbSize: 0.075,   // how wide, in m
  wobble: 0.014,      // the outline wavers up/down and in/out by up to this, in m
  wobbleSize: 0.9,
  bend: 0.045,        // the arm sags or arches along its length by up to this, in m
  droop: 0.025,       // its tip slumps by up to this, in m
  taper: 0.14,        // thinner or thicker towards the tip by up to this share
  thickness: 0.06,    // thicker or thinner overall by up to this share
  twist: 5.0,         // twisted along its length by up to this many degrees
  step: 0.06,         // mesh spacing along the faces, in m (finer over the edges)
  edgeSteps: 5,       // steps over each rounded edge
};

// a small seeded random generator (the same arm every visit)
function rand(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const uni = (lo, hi) => lo + (hi - lo) * next();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, uni, gauss };
}

// a sum of waves in random directions: smooth lumps, a function of position (so faces still meet)
function waves(R, n, size, amp) {
  const w = [];
  for (let i = 0; i < n; i++) {
    let x = R.gauss(), y = R.gauss(), z = R.gauss(); const l = Math.hypot(x, y, z) || 1;
    const f = (2 * Math.PI / size) * R.uni(0.7, 1.3);
    w.push([x / l * f, y / l * f, z / l * f, R.uni(0, 2 * Math.PI)]);
  }
  const k = amp / Math.sqrt(n);
  return (x, y, z) => { let s = 0; for (const [a, b, c, p] of w) s += Math.sin(x * a + y * b + z * c + p); return s * k; };
}

// points along one side of the box: fine over the rounded edges, coarser between
function samples(lo, hi, r, step, edgeSteps) {
  const L = hi - lo, edge = Math.min(r * 1.6, L / 2), out = new Set();
  for (let i = 0; i <= edgeSteps; i++) { out.add(+(edge * i / edgeSteps).toFixed(6)); out.add(+(L - edge * i / edgeSteps).toFixed(6)); }
  const mid = L - 2 * edge, n = Math.max(1, Math.round(mid / step));
  for (let k = 1; k < n; k++) out.add(+(edge + mid * k / n).toFixed(6));
  return [...out].sort((a, b) => a - b).map((v) => lo + v);
}

// The groundwork shared by every arm cut from the same box: the points over its faces (before shaping), which
// face and where on it each lies, the triangles, and which points coincide where faces meet.
const templates = new Map();
function template(box, detail) {
  const P = box.attributes.position, I = box.index;
  const key = `${detail}|${Array.from(P.array, (x) => x.toFixed(4)).join(',')}|${Array.from(I.array).join(',')}`;
  if (templates.has(key)) return templates.get(key);
  box.computeBoundingBox();
  const lo = box.boundingBox.min.toArray(), hi = box.boundingBox.max.toArray();
  const half = lo.map((v, i) => (hi[i] - v) / 2);
  const r = Math.min(CLAY.radius, Math.min(...half) * 0.7), rmax = r * (1 + CLAY.radiusVary * CLAY.shape);
  const step = CLAY.step / detail, edgeSteps = Math.max(3, Math.round(CLAY.edgeSteps * detail));
  const S = [0, 1, 2].map((i) => samples(lo[i], hi[i], rmax, step, edgeSteps));
  const pos = [], st = [], face = [], idx = [], corners = [];
  const v = (i) => [P.getX(i), P.getY(i), P.getZ(i)];
  for (let f = 0; f < I.count / 6; f++) {
    const q = [0, 1, 2, 5].map((j) => I.getX(f * 6 + j)); corners.push(q);
    const [v0, v1, , v3] = q.map(v);
    const fn = new THREE.Vector3(...v1.map((x, i) => x - v0[i])).cross(new THREE.Vector3(...v3.map((x, i) => x - v0[i])));
    const dA = v1.map((x, i) => Math.abs(x - v0[i])), dB = v3.map((x, i) => Math.abs(x - v0[i]));
    const A = dA.indexOf(Math.max(...dA)), B = dB.indexOf(Math.max(...dB));
    const sa = S[A].map((p) => [(p - v0[A]) / (v1[A] - v0[A]), p]).sort((a, b) => a[0] - b[0]);
    const sb = S[B].map((p) => [(p - v0[B]) / (v3[B] - v0[B]), p]).sort((a, b) => a[0] - b[0]);
    const base = pos.length / 3, na = sa.length, nb = sb.length;
    for (const [s, pa] of sa) for (const [t, pb] of sb) {
      const p = v0.slice(); p[A] = pa; p[B] = pb;
      pos.push(...p); st.push(s, t); face.push(f);
    }
    const at = (i, j) => base + i * nb + j, tri = [];
    for (let i = 0; i < na - 1; i++) for (let j = 0; j < nb - 1; j++) tri.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
    // face the way the box's face did
    const a = new THREE.Vector3().fromArray(pos, tri[0] * 3), b = new THREE.Vector3().fromArray(pos, tri[1] * 3).sub(a), c = new THREE.Vector3().fromArray(pos, tri[2] * 3).sub(a);
    if (b.cross(c).dot(fn) < 0) for (let n = 0; n < tri.length; n += 3) { const x = tri[n + 1]; tri[n + 1] = tri[n + 2]; tri[n + 2] = x; }
    for (const x of tri) idx.push(x);
  }
  const weld = new Map(), id = new Int32Array(pos.length / 3);
  for (let i = 0; i < id.length; i++) {
    const k = (Math.round(pos[i * 3] * 1e4) + 50000) * 1e10 + (Math.round(pos[i * 3 + 1] * 1e4) + 50000) * 1e5 + (Math.round(pos[i * 3 + 2] * 1e4) + 50000);
    if (!weld.has(k)) weld.set(k, weld.size);
    id[i] = weld.get(k);
  }
  const T = { lo, hi, half, centre: lo.map((x, i) => (x + hi[i]) / 2), r, pos: new Float32Array(pos), st: new Float32Array(st),
              face: new Uint8Array(face), corners, index: new Uint32Array(idx), weld: id, welds: weld.size };
  templates.set(key, T);
  return T;
}

// One arm's clay shape, as a function: where a point of the plain box ends up. The arm's own unevenness comes
// from its seed. lo, hi: the box's corners; s, t: where the point is across its face (0 … 1 each way; the
// face bulges most in the middle), or 0.5, 0.5 for a point that is not on a face's grid. clayArm uses it to
// build the arm; the bugs (bugs.js) use it to find the surface they walk on.
export function clayShape(lo, hi, seed) {
  const C = CLAY, k = C.shape, R = rand(seed);
  const half = lo.map((v, i) => (hi[i] - v) / 2), centre = lo.map((v, i) => (v + hi[i]) / 2);
  const r = Math.min(C.radius, Math.min(...half) * 0.7);
  const lumps = waves(R, 5, C.lumpSize, C.lumps * k);
  const rw = waves(R, 3, 0.7, 1);
  // thumb presses on the faces you see: the sides (±z) and the tip (+x)
  const thumbs = [];
  for (let i = 0; i < C.thumbs; i++) {
    const roll = R.next(), c = [0, 1, 2].map((a) => centre[a] + R.uni(-1, 1) * half[a] * (a === 0 ? 0.9 : 0.6));
    if (roll < 0.16) c[0] = hi[0]; else c[2] = roll < 0.58 ? hi[2] : lo[2];
    const s = C.thumbSize * R.uni(0.7, 1.3);
    thumbs.push([c[0], c[1], c[2], 1 / (s * s), C.thumbDepth * k * R.uni(0.6, 1.2)]);
  }
  const wobY = waves(R, 3, C.wobbleSize, C.wobble * k), wobZ = waves(R, 3, C.wobbleSize, C.wobble * k);
  const bend = R.uni(-1, 1) * C.bend * k, droop = R.uni(0.2, 1) * C.droop * k;
  const taperY = R.uni(-1, 1) * C.taper * k, taperZ = R.uni(-1, 1) * C.taper * k;
  const thickY = R.uni(-1, 1) * C.thickness * k, thickZ = R.uni(-1, 1) * C.thickness * k;
  const twist = THREE.MathUtils.degToRad(R.uni(-1, 1) * C.twist * k);
  const pillow = C.pillow * k, rv = C.radiusVary * k;
  let lastX = NaN, rr = r;
  // out: an array to write x, y, z into (at offset o)
  return function shape(x, y, z, s, t, out, o = 0) {
    if (x !== lastX) { lastX = x; rr = r * (1 + rv * Math.tanh(rw(x, 0, 0))); }
    // round: the nearest point of the shrunk box, then out by the radius (plus the bulge, lumps and presses)
    const cx = Math.min(Math.max(x, lo[0] + rr), hi[0] - rr), cy = Math.min(Math.max(y, lo[1] + rr), hi[1] - rr), cz = Math.min(Math.max(z, lo[2] + rr), hi[2] - rr);
    let dx = x - cx, dy = y - cy, dz = z - cz; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; dx /= dl; dy /= dl; dz /= dl;
    let press = 0;
    for (const [a, b, c, is2, dep] of thumbs) { const e = ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) * is2; if (e < 9) press -= dep * Math.exp(-e); }
    const push = rr + pillow * Math.sin(Math.PI * s) * Math.sin(Math.PI * t) + lumps(x, y, z) + press;
    let px = cx + dx * push, py = cy + dy * push, pz = cz + dz * push;
    // the whole arm, a little lopsided (u: along the arm, pivot end -1 … tip 1)
    const u = (px - centre[0]) / half[0], w = (u + 1) / 2;
    py = centre[1] + (py - centre[1]) * (1 + thickY + taperY * w);
    pz = centre[2] + (pz - centre[2]) * (1 + thickZ + taperZ * w);
    py += bend * (1 - u * u) + wobY(px, 0, 0) - droop * Math.max(0, u - 0.4) ** 2 / 0.36;
    pz += wobZ(px, 0, 0);
    const ang = twist * u, ry = py - centre[1], rz = pz - centre[2], co = Math.cos(ang), si = Math.sin(ang);
    out[o] = px; out[o + 1] = centre[1] + ry * co - rz * si; out[o + 2] = centre[2] + ry * si + rz * co;
    return out;
  };
}

// box: the model's arm (an indexed BufferGeometry: 6 quads, triangles (0,1,2) (0,2,3)); seed: any integer;
// detail: 1 (desktop) or less (phones: fewer points)
export function clayArm(box, seed, detail = 1) {
  const T = template(box, detail), n = T.pos.length / 3;
  const shape = clayShape(T.lo, T.hi, seed);
  const out = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const UV = box.attributes.uv, cu = T.corners.map((q) => q.map((i) => [UV.getX(i), UV.getY(i)]));
  for (let i = 0; i < n; i++) {
    const s = T.st[i * 2], t = T.st[i * 2 + 1];
    shape(T.pos[i * 3], T.pos[i * 3 + 1], T.pos[i * 3 + 2], s, t, out, i * 3);
    const q = cu[T.face[i]];
    uv[i * 2] = (1 - s) * (1 - t) * q[0][0] + s * (1 - t) * q[1][0] + s * t * q[2][0] + (1 - s) * t * q[3][0];
    uv[i * 2 + 1] = (1 - s) * (1 - t) * q[0][1] + s * (1 - t) * q[1][1] + s * t * q[2][1] + (1 - s) * t * q[3][1];
  }

  // smooth normals, shared where faces meet
  const acc = new Float32Array(T.welds * 3), ix = T.index, W = T.weld;
  for (let m = 0; m < ix.length; m += 3) {
    const a = ix[m] * 3, b = ix[m + 1] * 3, c = ix[m + 2] * 3;
    const ux = out[b] - out[a], uy = out[b + 1] - out[a + 1], uz = out[b + 2] - out[a + 2];
    const vx = out[c] - out[a], vy = out[c + 1] - out[a + 1], vz = out[c + 2] - out[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const j of [ix[m], ix[m + 1], ix[m + 2]]) { const o = W[j] * 3; acc[o] += nx; acc[o + 1] += ny; acc[o + 2] += nz; }
  }
  const nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = W[i] * 3, l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1;
    nrm[i * 3] = acc[o] / l; nrm[i * 3 + 1] = acc[o + 1] / l; nrm[i * 3 + 2] = acc[o + 2] / l;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(T.index.slice(), 1));
  return g;
}
