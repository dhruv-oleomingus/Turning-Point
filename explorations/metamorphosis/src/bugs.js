// The bugs: a few clay beetles that crawl on the column, up and down its pillars, as you turn it.
//
// Each bug is built here from data/bugs/bug1.json (made by tools/make_bug.py from art/BUG1.png): its shell
// is the painting raised into a dome over the shell's outline (a crease where the head shield meets the wing
// cases, and down the middle between them); its legs and antennae are clay sticks in the colours of the
// painted ones; each leg is stiff, in two parts with a knee. The legs walk in two tripods (front and back on
// one side with the middle one on the other): a foot pushes back while it is down, then the leg snaps
// forward, lifted at the hip and folded at the knee; the body bobs and rocks with the steps. They step as
// far as the bug goes, so they stop when it stops.
//
// The bugs live on the column (children of its turning stack) and walk on the arms' long faces, on the clay
// surface itself (clay.js gives it): each looks under its head, middle and tail and rides on the highest,
// so it climbs over the bulges and steps across the grooves between the arms. Scrolling moves them along
// their pillar, against the column's screw or with it. A bug that has gone a long way out of view above or
// below comes back from the other side, out of view, so each spends most of its time in view.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROW_H, HALF, PERIOD } from './structure.js';

export const BUGS = {
  size: 0.6,             // a bug's shell, nose to tail, in m (an arm is 0.3 tall)
  dome: 0.24,            // how high the shell rises, × its length
  stride: 0.11,          // how far a bug goes in one step of each tripod, × its length
  swing: 0.42,           // how far a leg swings forward and back, radians
  lift: 0.5,             // how far a stepping leg lifts at the hip, radians
  knee: 0.75,            // and folds at the knee, radians (the foot comes up well clear)
  stance: 0.6,           // the share of each step a foot is down (pushing back); the rest it swings forward
  bob: 0.025,            // how much the body rises and rocks with each step, × its length
  margin: 1.2,           // a bug goes round (out of view) this far (× its size) beyond the top or bottom of the view
  // pillar, side of the arm (1 or -1), across the arm (0: at the column's pivot … 1: the arm's tip),
  // where it starts (m above the middle of the view), speed along the pillar (m per scroll unit, against
  // the arms: + up, − down; the column's screw carries everything up by 1.65 m a unit), size
  bugs: [
    { pillar: 1, side: 1,  across: 0.52, start: -7.5, speed: -0.55, size: 1.0 },
    { pillar: 2, side: -1, across: 0.62, start: -4.8, speed: 0.4,   size: 0.9 },
    { pillar: 3, side: 1,  across: 0.45, start: -2.4, speed: -0.7,  size: 1.08 },
    { pillar: 4, side: -1, across: 0.58, start: 0.6,  speed: -0.4,  size: 0.95 },
    { pillar: 1, side: -1, across: 0.7,  start: 2.8,  speed: 0.5,   size: 0.85 },
    { pillar: 2, side: 1,  across: 0.5,  start: 5.0,  speed: -0.6,  size: 1.0 },
    { pillar: 3, side: -1, across: 0.66, start: 7.0,  speed: -0.45, size: 0.92 },
    { pillar: 4, side: 1,  across: 0.55, start: -0.8, speed: 0.35,  size: 1.02 },
  ],
};

const UP = new THREE.Vector3(0, 1, 0);

// ---------- the bug, built once ----------
function shellGeometry(spec) {
  const out = spec.outline, N = out.length, RINGS = 14, H = BUGS.dome, A = spec.aspect;
  const pos = [], uv = [], idx = [];
  const height = (x, y, s) => {
    let h = H * Math.pow(Math.max(0, 1 - s * s), 0.55);
    if (spec.collar != null) {
      h *= y > spec.collar ? 0.82 : 1;                                       // the head shield sits lower
      h -= 0.035 * Math.exp(-(((y - spec.collar) / 0.022) ** 2)) * (1 - s * s);   // the crease at the collar
      if (y < spec.collar) h -= 0.012 * Math.exp(-((x / 0.012) ** 2));      // and between the wing cases
    }
    return Math.max(0, h);
  };
  for (let j = 0; j <= RINGS; j++) {
    const s = Math.sin((j / RINGS) * Math.PI / 2);                           // denser towards the rim
    for (let k = 0; k < N; k++) {
      const th = (2 * Math.PI * k) / N, r = out[k] * s;
      const x = Math.cos(th) * r, y = Math.sin(th) * r;
      pos.push(x, y, height(x, y, s)); uv.push(x / A + 0.5, y + 0.5);
    }
  }
  for (let k = 0; k < N; k++) {                                              // a little skirt down to the surface
    const th = (2 * Math.PI * k) / N, r = out[k];
    pos.push(Math.cos(th) * r, Math.sin(th) * r, -0.03); uv.push(Math.cos(th) * r / A + 0.5, Math.sin(th) * r + 0.5);
  }
  for (let j = 0; j <= RINGS; j++) for (let k = 0; k < N; k++) {             // ring j to ring j + 1 (the last: the skirt)
    const a = j * N + k, b = j * N + (k + 1) % N, c = (j + 1) * N + k, d = (j + 1) * N + (k + 1) % N;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// a limb: a clay stick along its path, from its joint with the body (at the limb's origin) outwards: a round
// knob at the joint, then a tube that thins a little towards a rounded tip, in the painted colours along it
function limbGeometry(path, { radius, rise, end, joint }) {
  const flat = path.map((q) => new THREE.Vector3(q.p[0] - path[0].p[0], q.p[1] - path[0].p[1], 0));
  const flatCurve = new THREE.CatmullRomCurve3(flat, false, 'centripetal');
  const z = (t) => rise * Math.sin(Math.min(1, t / 0.4) * Math.PI / 2) * (1 - Math.max(0, (t - 0.4) / 0.6) ** 1.6) + end * t;
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, p = flatCurve.getPointAt(t); p.z = z(t); pts.push(p); }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const SEG = 40, RAD = 10, thick = (t) => radius * (1 - 0.3 * t);
  const tube = new THREE.TubeGeometry(curve, SEG, 1, RAD, false);
  // shape the tube: its radius thinning along it, the colours of the painted limb along it
  const cols = path.map((q) => new THREE.Color(q.c)), colour = (t) => {
    const f = t * (cols.length - 1), a = Math.floor(f);
    return cols[a].clone().lerp(cols[Math.min(a + 1, cols.length - 1)], f - a);
  };
  const P = tube.attributes.position, cc = new Float32Array(P.count * 3), c = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG; curve.getPointAt(t, c);
    const col = colour(t), r = thick(t);
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j;
      P.setXYZ(k, c.x + (P.getX(k) - c.x) * r, c.y + (P.getY(k) - c.y) * r, c.z + (P.getZ(k) - c.z) * r);
      cc.set([col.r, col.g, col.b], k * 3);
    }
  }
  tube.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  tube.computeVertexNormals();
  const ball = (t, r) => {
    const b = new THREE.SphereGeometry(r, 12, 9), p = curve.getPointAt(t), col = colour(t);
    b.translate(p.x, p.y, p.z);
    const bc = new Float32Array(b.attributes.position.count * 3);
    for (let v = 0; v < b.attributes.position.count; v++) bc.set([col.r, col.g, col.b], v * 3);
    b.setAttribute('color', new THREE.BufferAttribute(bc, 3));
    return b;
  };
  const parts = [tube.toNonIndexed(), ball(0, joint).toNonIndexed(), ball(1, thick(1)).toNonIndexed()];
  for (const g of parts) g.deleteAttribute('uv');
  const g = mergeGeometries(parts);
  parts.forEach((x) => x.dispose()); tube.dispose();
  return g;
}

// a stiff piece of leg from a to b (local), thinning from r0 to r1, coloured c0 to c1, with a ball at b
function stick(a, b, r0, r1, c0, c1) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, 10, 4, true);
  const col = new Float32Array(g.attributes.position.count * 3), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = P.getY(i) / len + 0.5, c = c0.clone().lerp(c1, t); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  const ball = new THREE.SphereGeometry(r1 * 1.18, 12, 9); ball.translate(b.x, b.y, b.z);
  const bc = new Float32Array(ball.attributes.position.count * 3);
  for (let i = 0; i < ball.attributes.position.count; i++) bc.set([c1.r, c1.g, c1.b], i * 3);
  ball.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const parts = [g.toNonIndexed(), ball.toNonIndexed()];
  parts.forEach((x) => x.deleteAttribute('uv'));
  return mergeGeometries(parts);
}

// a leg: from the hip (the limb's origin) up to a raised knee, then down to the foot. Returns the thigh (with
// a ball at the hip), the shin (from the knee, in the knee's own frame) and where the knee is
function legGeometry(path, { radius, rise, end, joint, knee = 0.42 }) {
  const pts = path.map((q) => new THREE.Vector2(q.p[0] - path[0].p[0], q.p[1] - path[0].p[1]));
  const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const at = (f) => { const L = f * lens[lens.length - 1]; let i = 1; while (i < lens.length - 1 && lens[i] < L) i++;
    const t = (L - lens[i - 1]) / (lens[i] - lens[i - 1] || 1); return pts[i - 1].clone().lerp(pts[i], t); };
  const cols = path.map((q) => new THREE.Color(q.c)), colour = (t) => {
    const f = Math.min(1, t) * (cols.length - 1), a = Math.floor(f); return cols[a].clone().lerp(cols[Math.min(a + 1, cols.length - 1)], f - a); };
  const k2 = at(knee), f2 = pts[pts.length - 1];
  const hip = new THREE.Vector3(0, 0, 0), K = new THREE.Vector3(k2.x, k2.y, rise), F = new THREE.Vector3(f2.x, f2.y, end);
  const thigh = stick(hip, K, radius * 1.15, radius, colour(0.12), colour(knee));
  const hipBall = new THREE.SphereGeometry(joint, 12, 9);
  const hc = new Float32Array(hipBall.attributes.position.count * 3), c0 = colour(0);
  for (let i = 0; i < hipBall.attributes.position.count; i++) hc.set([c0.r, c0.g, c0.b], i * 3);
  hipBall.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  const hb = hipBall.toNonIndexed(); hb.deleteAttribute('uv');
  const shin = stick(new THREE.Vector3(0, 0, 0), F.clone().sub(K), radius * 0.95, radius * 0.7, colour(knee + 0.05), colour(1));
  return { thigh: mergeGeometries([thigh, hb]), shin, knee: K };
}

export class Bugs {
  group = new THREE.Group();

  // structure: the column (structure.js, loaded); spec: data/bugs/bug1.json; texture: data/bugs/bug1(-lo).webp
  constructor(structure, spec, texture, viewCentreY) {
    this.structure = structure; this.viewCentreY = viewCentreY;
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    const shellMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, metalness: 0 });
    const limbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const shell = shellGeometry(spec);
    const legs = spec.legs.map((L) => ({ L, ...legGeometry(L.path, { radius: 0.032, rise: 0.15, end: -0.075, joint: 0.045 }) }));
    const antennae = spec.antennae.map((L) => ({ L, geo: limbGeometry(L.path, { radius: 0.016, rise: 0.06, end: 0.04, joint: 0.02 }) }));

    this.bugs = BUGS.bugs.map((cfg, b) => {
      const root = new THREE.Group(), body = new THREE.Group();
      root.add(body);
      body.scale.setScalar(BUGS.size * cfg.size);
      const s = new THREE.Mesh(shell, shellMat); s.castShadow = s.receiveShadow = true; s.position.z = 0.02; body.add(s);
      const limb = ({ L, geo }, z) => {
        const pivot = new THREE.Group();
        pivot.position.set(L.path[0].p[0], L.path[0].p[1], z);
        const m = new THREE.Mesh(geo, limbMat); m.castShadow = true; pivot.add(m); body.add(pivot);
        const tip = L.path[L.path.length - 1].p, dir = new THREE.Vector2(tip[0] - L.path[0].p[0], tip[1] - L.path[0].p[1]).normalize();
        return { pivot, L, axis: new THREE.Vector3(-dir.y, dir.x, 0) };
      };
      const leg = ({ L, thigh, shin, knee }) => {
        const pivot = new THREE.Group(), kneeJ = new THREE.Group();
        pivot.position.set(L.path[0].p[0], L.path[0].p[1], 0.06);
        const t = new THREE.Mesh(thigh, limbMat), sh = new THREE.Mesh(shin, limbMat);
        t.castShadow = sh.castShadow = true;
        kneeJ.position.copy(knee); kneeJ.add(sh); pivot.add(t, kneeJ); body.add(pivot);
        const tip = L.path[L.path.length - 1].p, dir = new THREE.Vector2(tip[0] - L.path[0].p[0], tip[1] - L.path[0].p[1]).normalize();
        return { pivot, knee: kneeJ, L, axis: new THREE.Vector3(-dir.y, dir.x, 0) };
      };
      const bug = {
        cfg, root, body,
        legs: legs.map(leg),
        antennae: antennae.map((x) => limb(x, 0.1)),
        pos: new THREE.Vector3(), quat: new THREE.Quaternion(), placed: false, seed: b * 1.7,
      };
      this.group.add(root);
      return bug;
    });
    structure.stack.add(this.group);
    this.tmp = { a: [0, 0, 0], v: new THREE.Vector3(), n: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), qa: new THREE.Quaternion() };
  }

  // a point on the long face of pillar p's arm, `side` of it, `across` it (0 … 1), at height y on the stack:
  // where it is on the clay (into `out`), the face's outward direction (into `normal`) and, if asked, the
  // direction along the arm towards its tip (into `along`)
  surface(p, side, across, y, out, normal, along) {
    const k = Math.floor(y / PERIOD), yp = y - k * PERIOD, mirrored = yp >= HALF;
    const ya = mirrored ? PERIOD - yp : yp;
    const row = THREE.MathUtils.clamp(Math.floor(ya / ROW_H) + 1, 1, 22);
    const arm = this.structure.arms.get(`${p}:${row}`);
    if (!arm) return false;
    const copy = mirrored ? 1 : 0, yIn = THREE.MathUtils.clamp(ya - (row - 1) * ROW_H, 0.001, ROW_H - 0.001);
    const zs = arm.flipped ? -side : side;
    const bx = arm.lo[0] + across * (arm.hi[0] - arm.lo[0]);
    const by = arm.flipped ? ROW_H - yIn : yIn, bz = zs > 0 ? arm.hi[2] : arm.lo[2];
    const a = arm.shape[copy](bx, by, bz, across, by / ROW_H, this.tmp.a);
    out.set(a[0], a[1], a[2]).applyMatrix4(arm.place[copy]);
    out.y += k * PERIOD;
    normal.set(0, 0, zs).transformDirection(arm.place[copy]);
    if (along) along.set(1, 0, 0).transformDirection(arm.place[copy]);
    return true;
  }

  // v: the scroll position; screw: how far the column's screw has carried it up (m, not wrapped); dt: seconds;
  // viewH: the view's height (m)
  update({ v, screw, dt, viewH = 8 }) {
    const W = viewH / 2 + BUGS.margin * BUGS.size, stackY = this.structure.stack.position.y;
    const follow = 1 - Math.exp(-dt * 14);
    const c = new THREE.Vector3(), h = new THREE.Vector3(), n = new THREE.Vector3(), nh = new THREE.Vector3(), ax = new THREE.Vector3();
    for (const bug of this.bugs) {
      const { cfg } = bug, len = BUGS.size * cfg.size;
      const went = cfg.speed * v;                                                // along the pillar, against the arms
      let yv = cfg.start + went + screw;                                         // above the middle of the view
      yv = ((yv + W) % (2 * W) + 2 * W) % (2 * W) - W;                            // round again, out of view
      const y = this.viewCentreY + yv - stackY;                                  // on the stack
      const wander = Math.sin(went * 1.1 + bug.seed) * 0.12;
      const across = THREE.MathUtils.clamp(cfg.across + wander, 0.15, 0.85);
      if (!this.surface(cfg.pillar, cfg.side, across, y, c, n, ax)) { bug.root.visible = false; continue; }
      // ride on the highest of what is under its head, middle and tail
      let lift = 0;
      for (const d of [-0.42, 0.42]) {
        if (this.surface(cfg.pillar, cfg.side, across, y + d * len, h, nh)) lift = Math.max(lift, h.sub(c).dot(n));
      }
      c.addScaledVector(n, lift + 0.004);
      // facing: the way it walks: along the pillar, and a little along the arm as it wanders across it
      const dir = Math.sign(cfg.speed) || 1, slope = Math.cos(went * 1.1 + bug.seed) * 0.12 * 1.1 * 2.26;
      const fwd = UP.clone().addScaledVector(ax, slope).multiplyScalar(dir);
      fwd.addScaledVector(n, -fwd.dot(n)).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, n);
      this.tmp.m.makeBasis(right, fwd, n);
      this.tmp.q.setFromRotationMatrix(this.tmp.m);
      // follow smoothly; jump when it has gone round (or the stack has)
      if (!bug.placed || bug.pos.distanceTo(c) > 1) { bug.pos.copy(c); bug.quat.copy(this.tmp.q); bug.placed = true; }
      else { bug.pos.lerp(c, follow); bug.quat.slerp(this.tmp.q, follow); }
      bug.root.position.copy(bug.pos); bug.root.quaternion.copy(bug.quat); bug.root.visible = true;

      // the walk: two tripods, each stepping once per stride. A foot that is down pushes steadily back; then
      // the leg snaps forward, lifted at the hip and folded at the knee, and comes down again
      const phase = (Math.abs(went) / (BUGS.stride * len * 2)) * Math.PI * 2, D = BUGS.stance;
      bug.legs.forEach((leg) => {
        const tripod = (leg.L.pair + (leg.L.side > 0 ? 1 : 0)) % 2;
        let f = phase / (Math.PI * 2) + tripod * 0.5 + leg.L.pair * 0.04; f -= Math.floor(f);
        const A = BUGS.swing * (leg.L.pair === 1 ? 1 : 0.85);
        let swing, lift;
        if (f < D) { swing = A * (1 - 2 * f / D); lift = 0; }                                   // down, pushing back
        else { const t = (f - D) / (1 - D), e = t * t * (3 - 2 * t); swing = A * (2 * e - 1); lift = Math.sin(Math.PI * t); }
        this.tmp.qa.setFromAxisAngle(leg.axis, -lift * BUGS.lift);
        leg.pivot.quaternion.setFromAxisAngle(this.tmp.n.set(0, 0, 1), leg.L.side * swing).multiply(this.tmp.qa);
        leg.knee.quaternion.setFromAxisAngle(leg.axis, -lift * BUGS.knee);
      });
      // the body rides the steps: up a little at each step, rocking towards the side that is pushing
      bug.body.position.z = BUGS.bob * len * Math.abs(Math.sin(phase));
      bug.body.rotation.y = BUGS.bob * 1.6 * Math.sin(phase);
      bug.antennae.forEach((ant, i) => {
        ant.pivot.quaternion.setFromAxisAngle(this.tmp.n.set(0, 0, 1), 0.12 * Math.sin(phase * 0.5 + i * 2 + bug.seed));
      });
    }
  }
}
