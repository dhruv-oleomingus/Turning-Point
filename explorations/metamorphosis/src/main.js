// Metamorphosis, second version: the column turns as you scroll, and between its turns other orders of
// life take over the frame: a school of fish swims past; a reef of coral rises and sinks.
// (The texts are in the About panel, in index.html.)
//
// One cycle of scrolling (units: see scroll.js) = the phases in TIMELINE, in order:
//   turn   – the column turns
//   school – the fish arrive from the left, first behind the column, then in front of it, cover the frame
//            and swim away to the right (school.js); in their wake the reef's background grows in behind
//            them and hides the column, so when they have passed the reef's water is there (reef.js)
//   reef   – the reef of art/COMPOSITE.psd: over its background its back corals slide up, then the rest,
//            back to front, until the picture is whole; one fish weaves across between the layers; then all
//            of it goes, in reverse, back to the column (reef.js)
//   trees    – the barks of TREES.psd (data/trees-psd/) pop up one by one, back to front, while the green
//            background grows in through the reaction–diffusion pattern; they drift a little as you scroll;
//            and the forest stands (reef.js, timing TREES)
//   moths    – one moth flies up across the forest, then a swarm follows and covers the frame; under it the
//            trees are taken away, so when it has flown on the column is there again (moths.js)
// The column keeps turning throughout, and a few clay bugs crawl on it, up and down its pillars (bugs.js).
// More interludes can be added as phases.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Structure, LOOK, U, HALF } from './structure.js';
import { Bugs } from './bugs.js';
import { School } from './school.js';
import { Reef, TREES } from './reef.js';
import { Moths, MOTHS } from './moths.js';
import { Scroll } from './scroll.js';

export const TIMELINE = {
  phases: [            // id, length in scroll units
    { id: 'turn', length: 2 },     // half a turn before the fish
    { id: 'school', length: 7 },   // the fish arrive, pass and leave the reef's background behind them
    { id: 'reef', length: 14 },    // the corals rise over it, a fish crosses, the reef sinks
    { id: 'turn', length: 2 },     // half a turn before the trees
    { id: 'trees', length: 7 },    // the barks pop up, the forest stands a while
    { id: 'moths', length: 10 },   // one moth flies up across it, then a swarm covers it and leaves the column
  ],
  turnsPerUnit: 0.25,  // turns of the column per scroll unit
};
// the view: on a wide screen, at least heightM tall and widthM wide, then zoomed in by zoomLandscape;
// on an upright screen (a phone), portraitWidthM wide (the column is about 6.3 m across its arms)
const VIEW = { widthM: 12, heightM: 5, zoomLandscape: 2, portraitWidthM: 6 };
const LIGHT = {
  sky: 2.1, ground: 0x8f8a7d,   // the soft light all round (and how light it is from below)
  key: 2.2,                     // the sun: a little less, so the shading is gentler
  shadow: 0.55,                 // how dark its shadows are (1: full)
  shadowMapPx: 2048,
};
const PAPER = 0xfbfaf6;

const params = new URLSearchParams(location.search);
const LOW = params.get('q') === 'lo' || (params.get('q') !== 'hi' && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820));
// The arms are clay (clay.js); ?flat shows the plain boxes of the model instead.
// ?stop: stop-motion: the column moves in steps, 12 a second, each a hair off, like an animated clay model
const CLAY_ON = !params.has('flat');
const STOP = params.has('stop') ? { fps: 12, jitter: 0.0025 } : null;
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
  const P = TIMELINE.phases, L = P.reduce((a, p) => a + p.length, 0);
  const cycle = Math.floor(v / L);
  let r = v - cycle * L;
  for (let i = 0; i < P.length; i++) {
    if (r < P[i].length || i === P.length - 1) return { cycle, index: i, phase: P[i].id, t: Math.min(1, r / P[i].length) };
    r -= P[i].length;
  }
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
  scene.add(new THREE.HemisphereLight(0xf7f3ea, LIGHT.ground, LIGHT.sky));
  const sun = new THREE.DirectionalLight(0xfffaf0, LIGHT.key);
  sun.castShadow = true;
  const sm = LOW ? LIGHT.shadowMapPx / 2 : LIGHT.shadowMapPx;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -4e-4; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;
  sun.shadow.intensity = LIGHT.shadow;
  scene.add(sun);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, done, total) => ui.progress(done / total);
  // the model's own atlases are replaced by the painted ones (tools/make_atlas.py publish)
  manager.setURLModifier((u) => u.replace('/textures_webp/hi/', `/textures_bold/${LOW ? 'lo' : 'hi'}/`));
  const texLoader = new THREE.TextureLoader(manager);

  // What the first view needs loads first: the column (model, paint, pattern fields) and the fish. The reef
  // and the trees (about 3 and 2 MB) load after the column is showing; they are needed only later.
  const [spec, reefSpec, treesSpec] = await Promise.all([
    fetch('data/scene.json').then((r) => r.json()),
    fetch('data/reef-psd/reef.json').then((r) => r.json()),
    fetch('data/trees-psd/trees.json').then((r) => r.json()),
  ]);
  const frame = new Frame(spec);
  const q = LOW ? '-lo' : '';
  U.uClay.value = CLAY_ON ? 1 : 0;
  const structure = new Structure();
  const [, fishTex, finTex, fishRig] = await Promise.all([
    new GLTFLoader(manager).loadAsync('models/structure_lowpoly.gltf').then((gltf) => structure.load(gltf, async (name) => {
      const field = await texLoader.loadAsync(`models/textures_bold/field/${name.replace('atlas_', 'field_')}.webp`);
      field.flipY = false;                              // glTF's UVs
      field.colorSpace = THREE.NoColorSpace;
      return { field };
    }, { clay: CLAY_ON, detail: LOW ? 0.55 : 1 })),
    texLoader.loadAsync(`data/fish/fish02${q}.webp`),
    texLoader.loadAsync(`data/fish/fish02-fin${q}.webp`),
    fetch('data/fish/fish02.json').then((r) => r.json()),
  ]);
  const school = new School(frame, spec.viewCentreY, fishTex, finTex, fishRig);
  school.behind = -(16 + structure.radius + 0.6);   // depth behind the column (the interludes sit 16 m in front of it)
  let reef = null, reveal = null;
  const loadReef = async () => {
    const reefLoader = new THREE.TextureLoader();
    // the bold reaction–diffusion pattern the backgrounds grow in through (the reef's and the trees')
    reveal = reveal || reefLoader.loadAsync('data/rd_reveal.webp').then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t; });
    const reefTex = (f) => reefLoader.loadAsync(`data/reef-psd/${f}${LOW ? '-lo' : ''}.${f === reefSpec.background ? 'jpg' : 'webp'}`);
    const [reefBg, reefLayers, soloTex, soloFin, mask] = await Promise.all([
      reefTex(reefSpec.background),
      Promise.all(reefSpec.layers.map((L) => reefTex(L.file))),
      reefLoader.loadAsync(`data/fish/fish02${q}.webp`),            // the reef's fish has its own copies (its own colour)
      reefLoader.loadAsync(`data/fish/fish02-fin${q}.webp`),
      reveal,
    ]);
    reef = new Reef(frame, spec.viewCentreY, reefSpec, { background: reefBg, layers: reefLayers, mask },
      { body: soloTex, fin: soloFin, rig: fishRig });
    scene.add(reef.group);
    if (window.tp) window.tp.reef = reef;
  };
  let trees = null, moths = null, bugs = null;
  // the bugs that crawl on the column (?nobugs: none)
  const loadBugs = async () => {
    if (params.has('nobugs')) return;
    const [tex, bspec] = await Promise.all([new THREE.TextureLoader().loadAsync(`data/bugs/bug1${q}.webp`),
      fetch('data/bugs/bug1.json').then((r) => r.json())]);
    bugs = new Bugs(structure, bspec, tex, spec.viewCentreY);
    if (window.tp) window.tp.bugs = bugs;
  };
  const loadMoths = async () => {
    const [tex, mspec] = await Promise.all([new THREE.TextureLoader().loadAsync(`data/moth/moths${q}.webp`),
      fetch('data/moth/moths.json').then((r) => r.json())]);
    moths = new Moths(frame, spec.viewCentreY, tex, mspec);
    scene.add(moths.group);
    if (window.tp) window.tp.moths = moths;
  };
  const loadTrees = async () => {
    const loader = new THREE.TextureLoader();
    const tex = (f) => loader.loadAsync(`data/trees-psd/${f}${LOW ? '-lo' : ''}.${f === treesSpec.background ? 'jpg' : 'webp'}`);
    const [bg, layers, mask] = await Promise.all([tex(treesSpec.background), Promise.all(treesSpec.layers.map((L) => tex(L.file))),
      reveal || loader.loadAsync('data/rd_reveal.webp').then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t; })]);
    trees = new Reef(frame, spec.viewCentreY, treesSpec, { background: bg, layers, mask }, null, TREES);
    scene.add(trees.group);
    if (window.tp) window.tp.trees = trees;
  };
  scene.add(structure.group, school.group);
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
  const resize = () => {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setSize(W, H, false); aspect = W / H;
  };
  addEventListener('resize', resize); new ResizeObserver(resize).observe(canvas); resize();

  const clock = new THREE.Clock();
  let swim = 0, stir = 0, prev = scroll.value, stopAt = -1, stopAngle = 0, lastViewH = 8;
  const tick = () => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const v = scroll.update(dt), speed = Math.abs(v - prev) / Math.max(dt, 1e-3); prev = v;
    swim += dt * (1 + Math.min(3, speed * 1.5));            // the fish swim harder while you scroll

    const state = evaluate(v);
    const angle = v * TIMELINE.turnsPerUnit * Math.PI * 2;
    if (STOP) {
      if (clock.elapsedTime - stopAt >= 1 / STOP.fps) { stopAt = clock.elapsedTime; stopAngle = angle + (Math.random() - 0.5) * 2 * STOP.jitter; }
      structure.setScrew(stopAngle);
    } else structure.setScrew(angle);
    bugs?.update({ v, screw: ((STOP ? stopAngle : angle) / (Math.PI * 2)) * HALF, dt, viewH: lastViewH });

    // the view
    const viewH = aspect < 1 ? VIEW.portraitWidthM / aspect : Math.max(VIEW.heightM, VIEW.widthM / aspect) / VIEW.zoomLandscape;
    const viewW = viewH * aspect; lastViewH = viewH;
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = viewH / 2; camera.bottom = -viewH / 2;
    const look = frame.point(0, spec.viewCentreY);
    camera.position.copy(look).addScaledVector(frame.toCamera, 40);
    camera.up.set(0, 1, 0); camera.lookAt(look); camera.updateProjectionMatrix();

    school.update({ p: state.phase === 'school' ? state.t : -1, clock: swim, viewW, viewH });
    stir += (Math.min(1, speed * 0.8) - stir) * (1 - Math.exp(-3 * dt));     // how fast you scroll, smoothed
    reef?.update({ p: state.phase === 'reef' ? state.t : -1, school: state.phase === 'school' ? state.t : -1,
                   time: clock.elapsedTime, viewW, viewH, stir, clock: swim });
    // the trees stand until the moths' swarm covers the frame, and are gone when it has passed
    const treesP = state.phase === 'trees' ? state.t : state.phase === 'moths' && state.t < MOTHS.swap ? 1 : -1;
    trees?.update({ p: treesP, time: clock.elapsedTime, viewW, viewH, stir });
    moths?.update({ p: state.phase === 'moths' ? state.t : -1, clock: swim, viewW, viewH, trees });

    ui.update({ degrees: angle * 180 / Math.PI, showTitle: state.cycle === 0 && state.index === 0 && state.t < 0.25 });
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  loadBugs().catch((e) => console.error('Metamorphosis: the bugs did not load', e));
  loadReef().catch((e) => console.error('Metamorphosis: the reef did not load', e))
    .then(() => loadTrees()).catch((e) => console.error('Metamorphosis: the trees did not load', e))
    .then(() => loadMoths()).catch((e) => console.error('Metamorphosis: the moths did not load', e));
  window.tp = { scroll, evaluate, structure, school, reef, TIMELINE, VIEW, LOOK, U };
}

start().catch((e) => {
  console.error(e);
  const l = document.getElementById('loader');
  if (l) l.innerHTML = '<span>Could not start — this needs WebGL 2.</span>';
});
