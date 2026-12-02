// The column: four pillars of rotated arms, assembled from the low-poly model and repeated upwards so it
// can turn like a screw for ever. Its arms wear their rust atlas textures, cut through by one bold
// reaction–diffusion labyrinth (data/rd_field.png) that is laid flat on every face. `spread` widens
// the cuts until the arms dissolve into lace, edged in the risograph pink, for the passage into the school.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROW_H = 0.3, HALF = 22 * ROW_H, PERIOD = 2 * HALF;
const COPIES = 3;
const twist = row => THREE.MathUtils.degToRad(2 * Math.max(0, row - 2));

export const LOOK = {
  rdTileM: 3.2,        // one tile of the labyrinth covers this many metres of steel (larger = bolder)
  cut: 0.71,           // threshold: the field above it is cut away (higher = fewer, thinner holes)
  spreadCut: 0.16,     // the threshold at full spread (the holes merge)
  occlusion: 0.4,
};

// Shared by the colour and the shadow materials.
export const U = {
  uGap: { value: new THREE.Vector4(0, 0, 1, 0) },
  uRight: { value: new THREE.Vector2(1, 0) },
  uAxis: { value: new THREE.Vector2() },
  uRadius: { value: 1 },
  uOcclusion: { value: LOOK.occlusion },
  uRD: { value: null },
  uRDScale: { value: 1 / LOOK.rdTileM },
  uCut: { value: LOOK.cut },
  uSpread: { value: 0 },
  uTip: { value: new THREE.Color('#ff48b0') },
};

const VERT_HEAD = /* glsl */`
varying vec3 vTpPos;
varying vec3 vTpN;
varying vec3 vTpWorld;`;
const VERT_BODY = /* glsl */`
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
uniform vec4 uGap;
uniform vec2 uRight;
uniform vec2 uAxis;
uniform float uRadius, uOcclusion;
uniform sampler2D uRD;
uniform float uRDScale, uCut;
bool tpInGap(vec3 w) {
  if (uGap.y <= 0.0 || abs(w.y - uGap.x) >= uGap.y) return false;
  return uGap.z * dot(w.xz - uAxis, uRight) > -uGap.w;
}
// The labyrinth, laid flat on each face: across the face and up it (top and bottom faces: in plan).
float tpField() {
  vec2 nh = normalize(vTpN.xz + vec2(1e-5, 0.0));
  vec2 p = abs(vTpN.y) > 0.7 ? vTpPos.xz : vec2(dot(vTpPos.xz, vec2(-nh.y, nh.x)), vTpPos.y);
  return texture2D(uRD, p * uRDScale + vec2(0.31, 0.17)).r;
}`;

function patchColour(mat) {
  mat.alphaTest = 0.5;
  mat.alphaToCoverage = true;
  mat.side = THREE.DoubleSide;
  mat.transparent = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_HEAD + `
uniform float uSpread;
uniform vec3 uTip;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (tpInGap(vTpWorld)) discard;`)
      // the rust colour only: the old fine slits (in the atlas's alpha) are left out
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  diffuseColor.rgb *= texture2D(map, vMapUv).rgb;
#endif
{
  float f = tpField();
  float w = max(fwidth(f), 1e-4);
  diffuseColor.a = clamp(0.5 + (uCut - f) / (2.0 * w), 0.0, 1.0);
  // while spreading, the cut edges glow pink: the pattern turning into living skin
  float rim = smoothstep(uCut - 0.16, uCut - 0.01, f) * uSpread;
  diffuseColor.rgb = mix(diffuseColor.rgb, uTip, rim * 0.85);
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

function depthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_HEAD)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (tpInGap(vTpWorld) || tpField() > uCut) discard;`);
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

  constructor() { this.group.add(this.stack); }

  async load(gltf, rdTexture) {
    U.uRD.value = rdTexture;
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
      add(src.material, src.geometry.clone().applyMatrix4(base.clone().multiply(local)));
      add(src.material, flipWinding(src.geometry.clone().applyMatrix4(base.clone().multiply(mirror).multiply(local))));
    }

    const depth = depthMaterial(), m4 = new THREE.Matrix4();
    for (const [mat, list] of byMat) {
      const g = mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      if (!g) continue;
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) this.radius = Math.max(this.radius, Math.hypot(pos.getX(i), pos.getZ(i)));
      if (mat.map) mat.map.anisotropy = 8;
      patchColour(mat);
      const mesh = new THREE.InstancedMesh(g, mat, COPIES);
      for (let i = 0; i < COPIES; i++) mesh.setMatrixAt(i, m4.makeTranslation(0, (i - 1) * PERIOD, 0));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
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
