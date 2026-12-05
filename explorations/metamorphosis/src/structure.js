// The column: four pillars of rotated arms, assembled from the low-poly model and repeated upwards so it
// can turn like a screw for ever. Each arm is remade as clay as it is placed (clay.js: every arm its own
// shape), unless the page asks for the plain boxes. Each arm reads two atlases laid out on the model's UVs:
//   models/textures_bold/{hi,lo}/atlas_*.webp – its paint (from art/atlas/*.png, published by
//                                                 tools/make_atlas.py); it is perforated only where
//                                                 the paint is transparent
//   models/textures_bold/field/field_*.webp    – the bold reaction–diffusion pattern, used only for the
//                                                 passage into the school: `spread` cuts it ever deeper
//                                                 until the arms dissolve into lace, edged in pink

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clayArm, clayShape } from './clay.js';

export const ROW_H = 0.3, HALF = 22 * ROW_H, PERIOD = 2 * HALF;
const COPIES = 3;
const twist = row => THREE.MathUtils.degToRad(2 * Math.max(0, row - 2));

export const LOOK = {
  cut: 1.01,           // the field's cut when not spreading: above 1, it cuts nothing (only the paint's
                       // transparency perforates). Lower it (e.g. 0.71) to cut the bold pattern too.
  spreadCut: 0.16,     // the field's cut at full spread (the holes merge into lace)
  occlusion: 0.25,
};

// Shared by the colour and the shadow materials.
export const U = {
  uGap: { value: new THREE.Vector4(0, 0, 1, 0) },
  uRight: { value: new THREE.Vector2(1, 0) },
  uAxis: { value: new THREE.Vector2() },
  uRadius: { value: 1 },
  uOcclusion: { value: LOOK.occlusion },
  uCut: { value: LOOK.cut },
  uSpread: { value: 0 },
  uTip: { value: new THREE.Color('#ff48b0') },
  uClay: { value: 1 },        // 1: a clay surface: soft hand-pressed bumps, a little mottled (0: plain; main.js, ?flat)
  uClayBump: { value: 0.0026 }, // how deep the bumps look, in m
};

// the clay surface: value noise over the arm's own position (so it turns with it)
const CLAY_GLSL = /* glsl */`
uniform float uClay, uClayBump;
float tpHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tpNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(tpHash(i), tpHash(i + vec3(1,0,0)), f.x), mix(tpHash(i + vec3(0,1,0)), tpHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(tpHash(i + vec3(0,0,1)), tpHash(i + vec3(1,0,1)), f.x), mix(tpHash(i + vec3(0,1,1)), tpHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float tpClayHeight(vec3 p) {
  return 0.5 * tpNoise(p * 11.0) + 0.3 * tpNoise(p * 31.0 + 7.0) + 0.2 * tpNoise(p * 83.0 + 3.0);
}
vec3 tpPerturb(vec3 surfPos, vec3 n, vec2 dH, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos)), sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDir;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}`;

const VERT_HEAD = /* glsl */`
varying vec3 vTpPos;
varying vec3 vTpN;
varying vec3 vTpWorld;
varying vec2 vTpUv;`;
const VERT_BODY = /* glsl */`
vTpUv = uv;
vTpPos = position;
vTpN = normal;
vec4 tpW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
tpW = instanceMatrix * tpW;
#endif
vTpWorld = (modelMatrix * tpW).xyz;`;

const FRAG_HEAD = /* glsl */`
varying vec3 vTpPos;
varying vec3 vTpN;
varying vec3 vTpWorld;
varying vec2 vTpUv;
uniform vec4 uGap;
uniform vec2 uRight;
uniform vec2 uAxis;
uniform float uRadius, uOcclusion;
uniform sampler2D uField, uPaint;
uniform float uCut;
bool tpInGap(vec3 w) {
  if (uGap.y <= 0.0 || abs(w.y - uGap.x) >= uGap.y) return false;
  return uGap.z * dot(w.xz - uAxis, uRight) > -uGap.w;
}
// the pattern, from this arm's field atlas
float tpField() { return texture2D(uField, vTpUv).r; }`;

function patchColour(mat, field) {
  mat.alphaTest = 0.5;
  mat.alphaToCoverage = true;
  mat.side = THREE.DoubleSide;
  mat.transparent = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uField: { value: field } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_HEAD + CLAY_GLSL + `
uniform float uSpread;
uniform vec3 uTip;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uClay > 0.5) {
  float h = tpClayHeight(vTpPos) * uClayBump;
  normal = tpPerturb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection);
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (tpInGap(vTpWorld)) discard;`)
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  diffuseColor *= texture2D(map, vMapUv);            // the paint, and its transparency (the perforations)
#endif
{
  float f = tpField();
  float w = max(fwidth(f), 1e-4);
  diffuseColor.a = min(diffuseColor.a, clamp(0.5 + (uCut - f) / (2.0 * w), 0.0, 1.0));
  // while spreading, the cut edges glow pink: the pattern turning into living skin
  float rim = smoothstep(uCut - 0.16, uCut - 0.01, f) * uSpread;
  diffuseColor.rgb = mix(diffuseColor.rgb, uTip, rim * 0.85);
  if (uClay > 0.5) diffuseColor.rgb *= 0.93 + 0.1 * tpNoise(vTpPos * 5.0);   // clay is a little mottled
}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{
  float r = length(vTpWorld.xz - uAxis) / uRadius;
  float occ = 1.0 - uOcclusion * (1.0 - smoothstep(0.08, 0.85, r));
  reflectedLight.indirectDiffuse *= occ;
  reflectedLight.directDiffuse *= mix(1.0, occ, 0.35);
}`);
  };
  mat.customProgramCacheKey = () => 'tp2-colour';
  mat.needsUpdate = true;
}

function depthMaterial(field, paint) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uField: { value: field }, uPaint: { value: paint } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_HEAD)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (tpInGap(vTpWorld) || tpField() > uCut || texture2D(uPaint, vTpUv).a < 0.5) discard;`);
  };
  m.customProgramCacheKey = () => 'tp2-depth';
  return m;
}

// Which arm fills each row of each pillar: its own if the model has it, otherwise the nearest one borrowed
// from another pillar (flipped if that helps it to be used only once).
function slotsFor(pillars) {
  const out = [], used = new Set(), key = (p, r, f) => `${p}:${r}:${f}`;
  for (const [p, rows] of pillars) for (const r of rows) if (r <= 22) used.add(key(p, r, false));
  for (const [p, rows] of pillars) for (let row = 1; row <= 22; row++) {
    if (rows.has(row)) { out.push({ pillar: p, row, source: `LP_P${p}_Box-${String(row).padStart(2, '0')}`, flipped: false }); continue; }
    let best = null;
    for (const [q, qrows] of pillars) if (q !== p) for (const rr of qrows) for (const f of [false, true]) {
      const score = Math.abs(rr - row) + (used.has(key(q, rr, f)) ? 6 : 0) + (f ? 0.01 : 0);
      if (!best || score < best.score) best = { q, rr, f, score };
    }
    if (!best) throw new Error(`no arm to borrow for P${p} row ${row}`);
    used.add(key(best.q, best.rr, best.f));
    out.push({ pillar: p, row, source: `LP_P${best.q}_Box-${String(best.rr).padStart(2, '0')}`, flipped: best.f });
  }
  return out;
}

function flipWinding(g) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const ix = g.index;
  for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); }
  ix.needsUpdate = true;
  return g;
}

export class Structure {
  group = new THREE.Group();
  stack = new THREE.Group();
  axis = new THREE.Vector3();
  radius = 0;
  // every arm of one period, for what walks on them (bugs.js): pillar, row (1 … 22), and for its two copies
  // (the lower half, and the mirrored upper half) where it is (box → stack) and its clay shape (box → box)
  arms = new Map();

  constructor() { this.group.add(this.stack); }

  // textures: (atlasName) => { field } (see main.js; the colour atlas is the material's map); an arm without an atlas is never cut
  // clay: remake the arms as clay (clay.js); detail: 1, or less for fewer points (phones)
  async load(gltf, textures, { clay = true, detail = 1 } = {}) {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    (root.getObjectByName('LP_Root') ?? root).getWorldPosition(this.axis);
    this.axis.y = 0;
    this.group.position.copy(this.axis);
    const toAxis = new THREE.Matrix4().makeTranslation(-this.axis.x, 0, -this.axis.z);

    const meshes = new Map(), pillars = new Map();
    root.traverse((o) => {
      const m = /^LP_P(\d)_Box-(\d\d)$/.exec(o.name);
      if (!m || !o.isMesh) return;
      meshes.set(o.name, o);
      const p = Number(m[1]);
      if (!pillars.has(p)) pillars.set(p, new Set());
      pillars.get(p).add(Number(m[2]));
    });
    const slots = slotsFor(new Map([...pillars].sort((a, b) => a[0] - b[0])));

    const flip = new THREE.Matrix4().makeTranslation(0, ROW_H, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI));
    const mirror = new THREE.Matrix4().makeTranslation(0, PERIOD, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    const byMat = new Map();
    const add = (mat, g) => { if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(g); };
    for (const s of slots) {
      const src = meshes.get(s.source);
      const pivot = root.getObjectByName(`LP_Pillar-${s.pillar}_Pivot`);
      const local = new THREE.Matrix4().makeTranslation(0, (s.row - 1) * ROW_H, 0).multiply(new THREE.Matrix4().makeRotationY(twist(s.row)));
      if (s.flipped) local.multiply(flip);
      const base = toAxis.clone().multiply(pivot.matrixWorld);
      const seed = (copy) => s.pillar * 1009 + s.row * 31 + copy * 503;
      const arm = (copy) => clay ? clayArm(src.geometry, seed(copy), detail) : src.geometry.clone();
      src.geometry.computeBoundingBox();
      const lo = src.geometry.boundingBox.min.toArray(), hi = src.geometry.boundingBox.max.toArray();
      const plain = (x, y, z, ss, t, out, o = 0) => { out[o] = x; out[o + 1] = y; out[o + 2] = z; return out; };
      this.arms.set(`${s.pillar}:${s.row}`, {
        pillar: s.pillar, row: s.row, flipped: s.flipped, lo, hi,
        place: [base.clone().multiply(local), base.clone().multiply(mirror).multiply(local)],
        shape: clay ? [clayShape(lo, hi, seed(0)), clayShape(lo, hi, seed(1))] : [plain, plain],
      });
      add(src.material, arm(0).applyMatrix4(base.clone().multiply(local)));
      add(src.material, flipWinding(arm(1).applyMatrix4(base.clone().multiply(mirror).multiply(local))));
    }

    const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);    // no field: never cut
    const opaque = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    none.needsUpdate = opaque.needsUpdate = true;
    const m4 = new THREE.Matrix4();
    for (const [mat, list] of byMat) {
      const g = mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      if (!g) continue;
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) this.radius = Math.max(this.radius, Math.hypot(pos.getX(i), pos.getZ(i)));
      const atlas = /LP_Atlas_(P\d_[A-Z])/.exec(mat.name)?.[1];
      const tex = atlas ? await textures(`atlas_${atlas}`) : null;
      if (mat.map) mat.map.anisotropy = 8;
      if (U.uClay.value) { mat.roughness = 0.97; mat.metalness = 0; }   // matte, like clay
      const field = tex ? tex.field : none;
      patchColour(mat, field);
      const mesh = new THREE.InstancedMesh(g, mat, COPIES);
      for (let i = 0; i < COPIES; i++) mesh.setMatrixAt(i, m4.makeTranslation(0, (i - 1) * PERIOD, 0));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depthMaterial(field, mat.map ?? opaque);
      this.stack.add(mesh);
    }
    U.uAxis.value.set(this.axis.x, this.axis.z);
    U.uRadius.value = this.radius;
  }

  // the screw: turning by `angle` raises the column by one half-period per turn
  setScrew(angle) {
    const t = ((angle / (Math.PI * 2)) * HALF % PERIOD + PERIOD) % PERIOD;
    this.group.rotation.y = angle;
    this.stack.position.y = t > PERIOD / 2 ? t - PERIOD : t;
  }

  setSpread(s) {
    U.uSpread.value = s;
    U.uCut.value = THREE.MathUtils.lerp(LOOK.cut, LOOK.spreadCut, s);
  }

  setGap(gap, right) {
    U.uGap.value.set(gap.centreY, gap.halfH, gap.side, gap.cross);
    U.uRight.value.set(right.x, right.z).normalize();
  }
}
