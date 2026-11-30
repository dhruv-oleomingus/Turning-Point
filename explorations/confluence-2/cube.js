/* =====================================================================
   explorations/confluence-2/cube.js — a cuboid in the middle of an empty
   page, its six faces covered in the pattern (each face its own peel.js
   sheet, drawn into a texture). Peel a face and the cube is open there: the
   inside works as a mask, and through every hole the diorama (art/diorama.glb)
   is seen standing inside the cube, dark walls round it. The pointer turns
   the view round the cube, so the scene inside moves with it.

   Drawing order (one three.js renderer, with the stencil):
     1. the holes in the faces turned to the viewer → stencil 1 (no colour)
     2. the cube's inner walls, where the stencil is 1
     3. the diorama, where the stencil is 1
     4. the faces themselves, over everything (their holes clear, their
        peeled pieces and shadows drawn)

   const c = await create(canvas, { manifest, cube, onReady, onPeel })
   c.layout(w, h) · c.view(mx, my) · c.render() · c.pick(clientX, clientY)
   c.down / move / up (clientX, clientY) · c.regrow() · c.peeling()
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function create(canvas, o) {
  const C = Object.assign({
    size: [1.6, 1.1, 1.1],   // width, height, depth
    yaw: -26, pitch: 14,     // how the cube turns at rest (degrees)
    swing: 34, tilt: 16,     // how far the pointer turns it, either way
    fill: .8,                // how much of the frame's height the cube takes
    px: 560,                 // texture pixels per unit of the cube's size
    zoom: 1,                 // the diorama inside: larger or smaller than fitting the front face
    background: "#f4f2ee", inside: "#16181d"
  }, o.cube || {});
  const M = o.manifest;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, stencil: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(C.background), 1);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, 1.5, .01, 200);
  const [W, H, D] = C.size;
  let need = true, raf = 0;
  const request = () => { need = true; if (!raf) raf = requestAnimationFrame(frame); };
  function frame() { raf = 0; if (need) { need = false; renderer.render(scene, cam); } }

  /* ---------- the faces: a peel sheet each ---------- */
  const DEFS = [
    { w: W, h: H, pos: [0, 0, D / 2], rot: [0, 0, 0], shade: .95 },
    { w: W, h: H, pos: [0, 0, -D / 2], rot: [0, Math.PI, 0], shade: .8 },
    { w: D, h: H, pos: [W / 2, 0, 0], rot: [0, Math.PI / 2, 0], shade: .84 },
    { w: D, h: H, pos: [-W / 2, 0, 0], rot: [0, -Math.PI / 2, 0], shade: .84 },
    { w: W, h: D, pos: [0, H / 2, 0], rot: [-Math.PI / 2, 0, 0], shade: 1 },
    { w: W, h: D, pos: [0, -H / 2, 0], rot: [Math.PI / 2, 0, 0], shade: .72 }
  ];
  let ready = 0;
  const faces = DEFS.map((d, i) => {
    const cv = document.createElement("canvas");
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const peel = TPPeel.create(cv, {
      surface: M.surface, pieces: M.pieces, pattern: M.pattern, dpr: 1.5,
      patternZoom: 1.6 + (i % 3) * .25, patternShift: { x: Math.sin(i * 2.3), y: Math.cos(i * 1.7) },   // each face its own part of the SVG
      onDraw: () => { tex.needsUpdate = true; request(); },
      onReady: () => { if (++ready === DEFS.length && o.onReady) o.onReady(); },
      onPeel: o.onPeel
    });
    const fw = Math.round(d.w * C.px), fh = Math.round(d.h * C.px);
    peel.layout(fw, fh);
    const geo = new THREE.PlaneGeometry(d.w, d.h);
    // 1: the holes, into the stencil
    const mask = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { map: { value: tex } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D map; varying vec2 vUv; void main(){ if (texture2D(map, vUv).a > .55) discard; gl_FragColor = vec4(0.0); }",
      colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp
    }));
    mask.renderOrder = 1;
    // 4: the face itself
    const skin = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, color: new THREE.Color().setScalar(d.shade) }));
    skin.renderOrder = 4;
    const g = new THREE.Group();
    g.position.set(...d.pos); g.rotation.set(...d.rot);
    g.add(mask, skin); scene.add(g);
    return { peel, tex, skin, g, w: d.w, h: d.h, fw, fh };
  });

  /* ---------- 2: the inner walls ---------- */
  const wallMats = [.7, .7, .55, 1, .85, .85].map(k => new THREE.MeshBasicMaterial({
    color: new THREE.Color(C.inside).multiplyScalar(k + .3), side: THREE.BackSide, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc
  }));
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallMats);
  walls.renderOrder = 2; scene.add(walls);

  /* ---------- 3: the diorama, standing inside ---------- */
  if (M.diorama && M.diorama.src) {
    try {
      const gltf = await new GLTFLoader().loadAsync(M.diorama.src);
      const root = gltf.scene, holder = new THREE.Group(), spin = new THREE.Group();
      root.updateMatrixWorld(true);
      root.traverse(m => {
        if (!m.isMesh) return;
        const flat = s => new THREE.MeshBasicMaterial({
          map: s.map || null, color: s.map ? 0xffffff : (s.color || new THREE.Color(0xffffff)), alphaTest: s.map ? .5 : 0, side: THREE.DoubleSide,
          stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc
        });
        m.material = Array.isArray(m.material) ? m.material.map(flat) : flat(m.material);
        m.renderOrder = 3;
      });
      // turned so the view saved with it (its camera) looks in through the front face
      const camNode = gltf.cameras && gltf.cameras[0];
      if (camNode) { camNode.updateMatrixWorld(true); spin.quaternion.copy(camNode.getWorldQuaternion(new THREE.Quaternion()).invert()); }
      spin.add(root); holder.add(spin); scene.add(holder);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(spin), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const s = Math.min(W / size.x, H / size.y) * C.zoom;
      holder.scale.setScalar(s);
      // centred across, its front just inside the front face (what stands behind runs deeper, masked)
      holder.position.set(-mid.x * s, -mid.y * s, D / 2 * .96 - box.max.z * s);
    } catch (e) { console.warn("Confluence 2: the diorama didn't load", e); }
  }

  /* ---------- the view ---------- */
  let aspect = 1.5, dist = 6;
  function layout(w, h) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    aspect = w / h; cam.aspect = aspect; cam.updateProjectionMatrix();
    const r = .5 * Math.hypot(W, H, D), t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    dist = r / (t * C.fill * Math.min(1, aspect));   // an upright frame: fit across instead
    request();
  }
  function view(mx, my) {
    const yaw = THREE.MathUtils.degToRad(C.yaw + mx * C.swing), pitch = THREE.MathUtils.degToRad(C.pitch + my * C.tilt);
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
    cam.lookAt(0, 0, 0);
    request();
  }

  /* ---------- the pointer: from the screen onto a face ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function aimAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
  }
  const toFace = (f, p) => { const l = f.g.worldToLocal(p.clone()); return { x: (l.x / f.w + .5) * f.fw, y: (.5 - l.y / f.h) * f.fh }; };
  function pick(cx, cy) {   // the face under the pointer (turned to the viewer), and where on it
    aimAt(cx, cy);
    const hit = ray.intersectObjects(faces.map(f => f.skin), false)[0];
    if (!hit) return null;
    const i = faces.findIndex(f => f.skin === hit.object);
    return Object.assign({ i }, toFace(faces[i], hit.point));
  }
  function onPlane(i, cx, cy) {   // where the pointer falls on a face's plane (also past its edges, while peeling)
    aimAt(cx, cy);
    const f = faces[i], n = new THREE.Vector3(0, 0, 1).applyQuaternion(f.g.getWorldQuaternion(new THREE.Quaternion()));
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, f.g.getWorldPosition(new THREE.Vector3())), p = new THREE.Vector3();
    return ray.ray.intersectPlane(pl, p) ? toFace(f, p) : null;
  }
  let active = -1, hovered = -1;
  function down(cx, cy) {
    const h = pick(cx, cy); if (!h) return false;
    if (faces[h.i].peel.down(h.x, h.y)) { active = h.i; return true; }
    return false;
  }
  function move(cx, cy) {
    if (active >= 0) { const p = onPlane(active, cx, cy); if (p) faces[active].peel.move(p.x, p.y); return true; }
    const h = pick(cx, cy);
    if (hovered >= 0 && (!h || h.i !== hovered)) faces[hovered].peel.move(-1e5, -1e5);   // no longer over it
    hovered = h ? h.i : -1;
    if (!h) return false;
    faces[h.i].peel.move(h.x, h.y);
    return !!faces[h.i].peel.at(h.x, h.y);   // over a piece: can be peeled
  }
  function up() { if (active >= 0) faces[active].peel.up(); active = -1; }

  layout(canvas.clientWidth || 600, canvas.clientHeight || 400); view(0, 0);
  return {
    layout, view, render: () => renderer.render(scene, cam), request, pick, down, move, up,
    peeling: () => active >= 0,
    regrow: () => { ready = 0; faces.forEach(f => f.peel.regrow()); },
    holes: () => faces.reduce((n, f) => n + f.peel.holes(), 0),
    canvas, faces
  };
}
window.TPCube = { create };
