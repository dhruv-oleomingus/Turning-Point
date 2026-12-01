/* =====================================================================
   explorations/confluence/diorama.js — the picture behind the sheet as a
   3D diorama: images cut out and extruded in Blender, exported as one
   glTF file (art/art.json → "diorama"; see art/README.md).

   The scene is seen from the camera saved with it. With "view": "fill" (the
   default) the camera turns to the middle of the diorama and closes in until
   the diorama fills the frame ("zoom" scales that); "view": "camera" keeps
   Blender's framing exactly. The pointer moves the camera sideways (and a
   little up and down) while it keeps looking at the middle of the diorama,
   so near pieces sweep one way and far ones the other: an aggressive
   parallax, the collage's depth showing through the holes. Images are drawn
   as they are (unlit), cut out where they are transparent.

   const d = await TPDiorama.create(canvas, settings, onReady)
   d.layout(w, h)  ·  d.draw(mx, my, dz)   mx, my: pointer, −1 … 1;
   dz: −1 … 1, how far the camera has moved in towards the scene (scrolling;
   "dolly" in art.json is how far 1 takes it, as a share of the way to the
   point it looks at; −1 takes it back by "back" of that way)
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

async function create(canvas, o, onReady) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(o.background || "#2b2f3a"), 1);
  const scene = new THREE.Scene();

  const gltf = await new GLTFLoader().loadAsync(o.src);
  scene.add(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  // every image as it is: unlit, cut out where it is transparent, seen from both sides
  gltf.scene.traverse(m => {
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const flat = mats.map(s => new THREE.MeshBasicMaterial({
      map: s.map || null, color: s.map ? 0xffffff : (s.color || new THREE.Color(0xffffff)),
      alphaTest: s.map ? .5 : 0, side: THREE.DoubleSide
    }));
    m.material = Array.isArray(m.material) ? flat : flat[0];
  });

  // the camera saved in Blender (else one in front of the scene), as it stands at the start
  const box = new THREE.Box3().setFromObject(gltf.scene), centre = box.getCenter(new THREE.Vector3());
  let base = gltf.cameras && gltf.cameras[0];
  const cam = new THREE.PerspectiveCamera(30, 1.5, .01, 1000);
  if (base) {
    base.updateMatrixWorld(true);
    cam.position.setFromMatrixPosition(base.matrixWorld);
    cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(base.matrixWorld));
    cam.fov = base.fov; cam.near = base.near; cam.far = base.far;
  } else {
    const size = box.getSize(new THREE.Vector3());
    cam.position.copy(centre).add(new THREE.Vector3(0, 0, Math.max(size.x, size.y) * 2.2));
    cam.lookAt(centre);
  }
  const baseAspect = base ? (base.aspect || 1.5) : 1.5;
  const fill = (o.view || "fill") !== "camera";
  if (fill) cam.lookAt(centre);
  const home = cam.position.clone(), q0 = cam.quaternion.clone();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q0), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q0);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q0);
  // it keeps looking at this point: straight ahead, as deep as the middle of the diorama
  const depth = Math.max(.01, centre.clone().sub(home).dot(fwd)) * (o.pivot || 1);
  const pivot = home.clone().add(fwd.clone().multiplyScalar(depth));
  // how far it swings round that point, either way, as the pointer crosses the frame (degrees)
  const rad = THREE.MathUtils.degToRad;
  const pan = Math.tan(rad(o.swing != null ? o.swing : 14)) * depth, lift = Math.tan(rad(o.tilt != null ? o.tilt : 5)) * depth;
  // how wide and tall the diorama stands in view, from the camera at rest (tangents of the half-angles)
  let spanX = 0, spanY = 0;
  const inv = new THREE.Matrix4().compose(home, q0, new THREE.Vector3(1, 1, 1)).invert(), v = new THREE.Vector3();
  gltf.scene.traverse(m => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      if (v.z < -1e-4) { spanX = Math.max(spanX, Math.abs(v.x / -v.z)); spanY = Math.max(spanY, Math.abs(v.y / -v.z)); }
    }
  });
  const zoom = o.zoom || 1, baseTan = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);

  let w = 1, h = 1;
  function layout(nw, nh) {
    w = nw; h = nh;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    const a = w / h;
    let tv;
    if (fill && spanX && spanY) tv = Math.min(spanY, spanX / a) / zoom;   // the diorama covers the frame (zoom > 1 closer)
    else tv = (a > baseAspect ? baseTan * baseAspect / a : baseTan) / zoom;   // as Blender framed it: a wider frame keeps its width, a narrower its height
    cam.aspect = a;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tv));
    cam.updateProjectionMatrix();
  }
  const dolly = o.dolly != null ? o.dolly : .7;
  // closer in (scrolling): only a part of the frame in view, from (x, y), z times closer — the same as the sheet in front
  let vx = 0, vy = 0, vz = 1;
  function setView(x, y, z) { vx = x; vy = y; vz = z; }
  function draw(mx, my, dz = 0) {
    if (vz > 1.0001) cam.setViewOffset(w, h, vx, vy, w / vz, h / vz); else cam.clearViewOffset();
    const z = Math.max(-1, Math.min(1, dz)), inn = z >= 0 ? z * dolly : z * (o.back != null ? o.back : .3), k = 1 - Math.max(0, inn);   // closer in, the same turn of the head is a smaller sway
    cam.position.copy(home).addScaledVector(fwd, depth * inn).addScaledVector(right, mx * pan * k).addScaledVector(up, -my * lift * k);
    cam.up.copy(up);
    cam.lookAt(pivot);
    renderer.render(scene, cam);
  }
  onReady && onReady();
  return { layout, draw, setView, canvas };
}

window.TPDiorama = { create };
export { create };
