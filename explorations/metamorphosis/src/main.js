// Metamorphosis, second version: the column turns as you scroll; its labyrinth spreads and becomes a
// school of fish that swims across the frame, leaving the column turning behind it. Then again.
//
// One cycle of scrolling (units: see scroll.js) =
//   turn   – the column turns (and the passages appear inside it, in the first cycles)
//   school – the cuts spread, the fish form out of the labyrinth and swim past, the cuts close again
// The column keeps turning throughout. More such interludes (other creatures) can be added as phases.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Structure } from './structure.js';
import { Passages } from './passages.js';
import { School } from './school.js';
import { Scroll } from './scroll.js';

export const TIMELINE = {
  turn: 8,             // scroll units of turning before the school
  school: 7,           // scroll units for the school to form, pass and leave
  turnsPerUnit: 0.25,  // turns of the column per scroll unit (2 turns per turn phase)
};
const VIEW = { widthM: 3, heightM: 5.5, zoomLandscape: 2, zoomPortrait: 2 / 1.75 / 1.2 };
const LIGHT = { sky: 1.35, key: 2.7, shadowMapPx: 2048 };
const PAPER = 0xfbfaf6;

const params = new URLSearchParams(location.search);
const LOW = params.get('q') === 'lo' || (params.get('q') !== 'hi' && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820));
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The view the column is seen from (saved with the model, in Blender's axes).
class Frame {
  constructor(spec) {
    const v = (e) => new THREE.Vector3(e[0], e[2], -e[1]);
    this.centre = v(spec.lock.centreBlender);
    this.toCamera = v(spec.lock.viewDirBlender).multiplyScalar(-1).normalize();
    this.right = v(spec.lock.rightBlender).normalize();
    this.up = new THREE.Vector3(0, 1, 0);
  }
  point(x, y, z = 0) { return this.centre.clone().addScaledVector(this.right, x).setY(y).addScaledVector(this.toCamera, z); }
  orient(o) { o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.right, this.up, this.toCamera)); }
}

export function evaluate(v) {
  const L = TIMELINE.turn + TIMELINE.school, cycle = Math.floor(v / L), r = v - cycle * L;
  return r < TIMELINE.turn
    ? { cycle, phase: 'turn', t: r / TIMELINE.turn }
    : { cycle, phase: 'school', t: (r - TIMELINE.turn) / TIMELINE.school };
}

// what the school phase does, by its progress p (0 … 1)
function schoolAt(p) {
  return {
    travel: THREE.MathUtils.lerp(0.3, 0.92, p),                  // its dense middle crosses the centre at p ≈ .32; the last leave near p = 1
    reveal: smoothstep(0.02, 0.32, p),                          // the fish form out of the labyrinth
    spread: smoothstep(0, 0.22, p) * (1 - smoothstep(0.55, 0.85, p)),   // the column's cuts open and close
  };
}

class UI {
  loader = document.getElementById('loader');
  bar = this.loader.querySelector('i');
  title = document.getElementById('title');
  hint = document.getElementById('hint');
  counter = document.getElementById('counter');
  last = ''; hinted = false;
  progress(x) { this.bar.style.width = `${Math.round(Math.min(1, x) * 100)}%`; }
  ready() { this.progress(1); this.loader.classList.add('done'); setTimeout(() => this.loader.remove(), 900); this.hint.classList.remove('hidden'); }
  hideHint() { if (!this.hinted) { this.hinted = true; this.hint.classList.add('hidden'); } }
  update({ degrees, showTitle }) {
    const d = Math.round(degrees), s = `${d < 0 ? '−' : ''}${String(Math.abs(d)).padStart(4, '0')}°`;
    if (s !== this.last) this.counter.textContent = this.last = s;
    this.title.classList.toggle('hidden', !showTitle);
  }
}

async function start() {
  const canvas = document.getElementById('stage'), ui = new UI();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.75 : 2));
  renderer.setClearColor(PAPER);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xf7f3ea, 0x4a473d, LIGHT.sky));
  const sun = new THREE.DirectionalLight(0xfffaf0, LIGHT.key);
  sun.castShadow = true;
  const sm = LOW ? LIGHT.shadowMapPx / 2 : LIGHT.shadowMapPx;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -4e-4; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;
  scene.add(sun);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, done, total) => ui.progress(done / total);
  if (LOW) manager.setURLModifier((u) => u.replace('/textures_webp/hi/', '/textures_webp/lo/'));
  const texLoader = new THREE.TextureLoader(manager);

  const spec = await (await fetch('data/scene.json')).json();
  const frame = new Frame(spec);
  const [gltf, rd, fishTex] = await Promise.all([
    new GLTFLoader(manager).loadAsync('models/structure_lowpoly.gltf'),
    texLoader.loadAsync('data/rd_field.png'),
    texLoader.loadAsync(LOW ? 'data/fish/fish01-lo.webp' : 'data/fish/fish01.webp'),
  ]);
  rd.wrapS = rd.wrapT = THREE.RepeatWrapping;
  rd.colorSpace = THREE.NoColorSpace;
  rd.anisotropy = 8;

  const structure = new Structure();
  await structure.load(gltf, rd);
  const passages = new Passages(frame, spec.viewCentreY, structure.radius);
  const school = new School(frame, spec.viewCentreY, fishTex, rd);
  scene.add(structure.group, passages.mesh, school.group);
  structure.group.visible = params.get('hide') !== 'structure';

  sun.position.copy(frame.point(-6, spec.viewCentreY + 8, 12));
  sun.target.position.copy(frame.point(0, spec.viewCentreY, 0));
  scene.add(sun.target);
  const sc = sun.shadow.camera, h = structure.radius + 0.5;
  sc.left = -h * 1.6; sc.right = h * 1.6; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40;
  sc.updateProjectionMatrix();

  const scroll = new Scroll(Number(params.get('s') ?? 0));
  scroll.onInput(() => ui.hideHint());
  ui.ready();

  let aspect = 1, W = 1, H = 1;
  const res = new THREE.Vector2();
  const resize = () => {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setSize(W, H, false); aspect = W / H;
    renderer.getDrawingBufferSize(res);
  };
  addEventListener('resize', resize); new ResizeObserver(resize).observe(canvas); resize();

  const clock = new THREE.Clock();
  let swim = 0, prev = scroll.value;
  const tick = () => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const v = scroll.update(dt), speed = Math.abs(v - prev) / Math.max(dt, 1e-3); prev = v;
    swim += dt * (1 + Math.min(3, speed * 1.5));            // the fish swim harder while you scroll

    const state = evaluate(v);
    const angle = v * TIMELINE.turnsPerUnit * Math.PI * 2;
    structure.setScrew(angle);

    // the view
    const viewH = Math.max(VIEW.heightM, VIEW.widthM / aspect) / (aspect < 1 ? VIEW.zoomPortrait : VIEW.zoomLandscape);
    const viewW = viewH * aspect, view = { height: viewH };
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = viewH / 2; camera.bottom = -viewH / 2;
    const look = frame.point(0, spec.viewCentreY);
    camera.position.copy(look).addScaledVector(frame.toCamera, 40);
    camera.up.set(0, 1, 0); camera.lookAt(look); camera.updateProjectionMatrix();

    const s = state.phase === 'school' ? schoolAt(state.t) : { travel: 0, reveal: 0, spread: 0 };
    structure.setSpread(s.spread);
    school.update({ ...s, clock: swim, viewW, viewH, res });
    structure.setGap(passages.update(state, view, W, H), frame.right);

    ui.update({ degrees: angle * 180 / Math.PI, showTitle: state.cycle === 0 && state.phase === 'turn' && state.t < 0.25 });
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.tp = { scroll, evaluate, structure, school, TIMELINE };
}

start().catch((e) => {
  console.error(e);
  const l = document.getElementById('loader');
  if (l) l.innerHTML = '<span>Could not start — this needs WebGL 2.</span>';
});
