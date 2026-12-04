// ====================================================================================================================
// TRANSITIONS: the joins between the sequences, each on its own so it can be changed without touching the
// sequences either side.
//
//   1. start -> cells        after the first split the ground turns from black to white and the torn edge goes
//   2. cells -> jali         once the card is full: the D chime, the fade to grey, and the moment presses go to the jali
//   3. cells -> environment  the green page coming through, and the old pull-back to the map (SWITCHED OFF)
//   4. jali -> environment   press 9: the arch gateway, after the last column of jali panels, at the right of the view.
//                            A moment later a person steps out from behind its jamb, through the dark doorway, and walks
//                            on to the right, the camera following, laying a line of grass blocks as they go; where they
//                            stop, the D chime and the whole picture turns white; then the view pulls back and taps pop
//                            people in two (4b)
// ====================================================================================================================

// ---------- 1. start -> cells ----------
// after the first split: the view pulls back, the ground turns white, and the torn edge gives way to plain cells
// (the pull-back itself is micro.zk easing to zoomTarget(), in updateMicro())
// the ground the first cell lies on
const START_BG = new THREE.Color(0.02, 0.016, 0.015);
function updateStartToCells(dt, u, cs) {
    const split = cs.length > 1, e = 1 - Math.exp(-dt * 2.4);
    micro.white += ((split ? 1 : 0) - micro.white) * e; micro.torn += ((split ? 0 : 1) - micro.torn) * (1 - Math.exp(-dt * 3));
    u.torn.value = micro.torn; u.bgCol.value.setRGB(lerp(START_BG.r, 0.985, micro.white), lerp(START_BG.g, 0.98, micro.white), lerp(START_BG.b, 0.97, micro.white));
    document.body.classList.toggle("dark", micro.white < 0.5 || u.gray.value > 0.5);
}

// ---------- 2. cells -> jali ----------
function resetCellsToJali() { micro.grayT = 0; }
function updateCellsToJali(dt, u, cs) {
    // the end: once the page is full and the last chain has settled, everything fades to grey over a few seconds
    const full = micro.envLevel || micro.forceGray || (cs.length >= MICRO_MAX - 2 && !(micro.pending && micro.pending.length)); // (straight into level 2: as if it were full)
    if (full) { const was = micro.grayT || 0; micro.grayT = was + dt; if (was < 0.25 && micro.grayT >= 0.25) chimeFirst(); } // the D chime again as the fade begins
    u.gray.value = full ? smooth(Math.min(1, Math.max(0, (micro.grayT - 0.25) / 1.1))) : 0;
}
// presses go to the jali once the grey has mostly come in
const jaliReady = () => microMat.uniforms.gray.value > 0.6;

// ---------- 3. cells -> environment (switched off: GO_ON is false) ----------
const LAYER_AT = [1e9, 1e9, 1e9, 28]; // only the last is used now: at 28 cells the green page comes through // how many cells it takes for each next picture to come through: map, jali, jali, the green page cellMapsTex.minFilter = THREE.LinearMipmapLinearFilter; cellMapsTex.anisotropy = 4;
function updateCellsToEnvironment(dt, u, cs) {
    // when the map has taken over (or most of the tiling), the green page comes through by reaction diffusion
    const L = micro.layers, maps = cs.filter(c => c.kind === 2).length, jalis = cs.length - maps;
    const GO_ON = false; // the step on to the green page is switched off for now: the tiling stays
    if (GO_ON && L.t[3] < 0 && (maps >= LAYER_AT[3] || jalis === 0)) { L.t[3] = 0; frameArrival(); introZoom = arrival.z0; fitCamera(); hint(""); }
    if (L.t[3] >= 0) L.t[3] += dt;
    const T = reduced ? 0.8 : 2.8, pr = L.t[3] < 0 ? 0 : Math.min(1, L.t[3] / T);
    u.rev.value.set(0, 0, 0, pr);
    if (L.t[3] > T + 0.2) { document.body.classList.remove("dark"); micro.phase = "done"; micro.held = null; enterWait = 0.4; u.rev.value.set(0, 0, 0, 0); }
}
function updatePullBack(dt, u, cs, cx, cy) {
  // the culture has filled the screen: the view pulls back and back, the cells shrink to a fine grain, and that grain
  // is the paper; the paper (already there underneath, seen from very close) pulls back with it and takes over
  const T = reduced ? 1.5 : 5.2, s = Math.min(1, micro.t / T), e = ease(s);
  u.orbC.value.set(cx, cy); u.orbR.value = 1e5; u.wrap.value = 1 + smooth(s / 0.18);
  u.k.value = Math.exp(Math.log(0.045) * e); u.tissueA.value = 1; u.bgA.value = 1;
  u.dissolve.value = -0.12 + 1.24 * smooth((s - 0.5) / 0.5);
  layBugs(cs, true); // again, now the pull-back for this frame is known
  introZoom = arrival.z0 * Math.exp(Math.log(0.25) * (1 - e)); fitCamera();
  if (s >= 1) { micro.phase = "map"; micro.t = 0; u.dissolve.value = -1; u.wrap.value = 0; introZoom = arrival.z0; fitCamera(); }
}

// ---------- 4. jali -> environment ----------
// Once the jali is done (press 8: four columns of carved panels, jali-sequence.js), press 9 sets the arch gateway down
// straight after the last column, as tall as the card, and the camera glides on until it stands at the right of the
// view, the jali beside it, its doorway running off the edge (your mockup). A moment later the first person steps out
// from behind the arch's jamb. As they step out of it, the grass band rolls out from the doorway to the right of the
// view, the D chime plays, and the black turns white: the jali's holes, the doorway and all round go white, the carving
// stays (your Transition previs). They walk on a little and stop; from then on people keep to the line of the grass, and
// the camera follows them along it, the band rolling on ahead. Two pictures make the arch: arch.jpg, the whole of it, drawn
// behind everything; archfront.png, only its frame (the doorway clear), drawn over whoever is inside the doorway, so they
// can be behind the jamb.
const ARCH_TEX = new THREE.TextureLoader().load("data/arch.jpg");
const ARCH_FRONT_TEX = new THREE.TextureLoader().load("data/archfront.png"); ARCH_FRONT_TEX.encoding = THREE.sRGBEncoding;
const ARCH_ASP = 636 / 1491, ARCH_FRONT_TOP = 116 / 1491; // the arch's width to its height; where the front picture starts down it
const ENV_PRESSES = 8;     // the arch's press; after it, presses go to the people
const GROUND_Y = 0.985;    // the arch's floor, in card heights down it: where people stand
const PERSON_H = TUNE.personH;      // how tall a person stands, in card heights (the arch is 1)
const ARCH_AT = TUNE.archAt;      // where the arch's right edge stands across the view (the jali to its left)
const DOOR_X = TUNE.doorX;       // the doorway's left edge (the jamb's inner face), across the arch: the grass starts here
// the arch, in card widths from the jali card's left edge: its left edge and its width (it is as tall as the card)
function archRect() { const Ac = FR.w / FR.h; return { x: jaliPanelsEnd(), w: ARCH_ASP / Ac }; }
// where the camera goes: the arch's right edge ARCH_AT across the view; later following the people along the line
function envPanTarget(stage) {
  const a = archRect(), base = a.x + a.w - ARCH_AT;
  return micro.envFollowX == null ? base : Math.max(base, micro.envFollowX - TUNE.followLead);
}
const GRASS_PATH = TUNE.grassPath; // how far past the arch the first person walks before stopping, in card widths (the camera following, so the arch goes out of view)
const PATH_SPEED = TUNE.pathSpeed; // how fast the first person walks out (in their own sizes a second)
const GRASS_TEX = new THREE.TextureLoader().load("data/green.jpg"); GRASS_TEX.encoding = THREE.sRGBEncoding;
// the grass: flat panels of the olive paper standing face on, side by side in one band, as in your Postcard 4, the
// walker's feet a little below its top edge; each panel a touch lighter or darker than the next, so the joins show
const GRASS_GEO = new THREE.PlaneGeometry(1, 1.6); GRASS_GEO.translate(0.5, 0.08, 0); // from its left edge; its top 0.88 of a band above the feet line, and on down well past the card's foot (cut off there: flush)
const grassMats = [1, 0.95, 1.03, 0.97].map(k => new THREE.MeshBasicMaterial({ map: GRASS_TEX, color: new THREE.Color(k, k, k), depthTest: false, depthWrite: false })); // drawn first, behind the people
const GRASS_BAND = TUNE.grassBand; // the band's height, of a person's height (the previs)
const grassM = new THREE.Matrix4(), grassS = new THREE.Vector3();
// a panel of the band, from x0 along, width w, at depth z; it grows down from the feet line into place
function layGrass(x0, z, w, personH) {
  const m = new THREE.Mesh(GRASS_GEO, grassMats[micro.grass.length % grassMats.length]); m.matrixAutoUpdate = false; m.frustumCulled = false;
  m.renderOrder = -1; m.userData = { t: 0, x0, z, w, h: GRASS_BAND * personH }; scene.add(m); micro.grass.push(m); placeGrass(m, 0); return m;
}
function placeGrass(m, k) {
  const u = m.userData; m.matrix.makeTranslation(u.x0, 0, u.z).multiply(UPRIGHT).multiply(grassM.makeScale(u.w, Math.max(0.001, u.h * k), 1)); m.matrixWorldNeedsUpdate = true;
}
// the band rolling out to the right edge of the view (and on, as the camera follows): a panel at a time
function rollGrass(dt) {
  const G = micro.grassRoll; if (!G) return;
  const want = screenToTile(FR.x + FR.w * 1.02, 0)[0], g = groundOf(want, GROUND_Y - 0.02); if (!g) return;
  G.t -= dt; while (G.t <= 0 && G.end < g.x) { layGrass(G.end, G.z, G.w, G.h); G.end += G.w; G.t += 0.05; }
  if (G.start == null) G.start = G.end - G.w * Math.max(1, micro.grass.length);
  if (micro.envLevel) { const l = groundOf(screenToTile(FR.x - FR.w * 0.02, 0)[0], GROUND_Y - 0.02); while (l && G.start > l.x) { G.start -= G.w; layGrass(G.start, G.z, G.w, G.h); } } // (the view pulled back: on to the left too)
  if (G.t < 0) G.t = 0;
}
// the words in the card's white space as the first person walks out of the arch: [when, what] (an empty one clears)
const CARD_HINTS = [[0, "tap a person to split them"], [TUNE.hint2, "four of them will merge"], [TUNE.hintEnd, ""]];
let cardHintEl = null;
function cardHint(text) {
  if (!cardHintEl) {
    cardHintEl = document.createElement("div"); cardHintEl.id = "cardHint"; cardHintEl.setAttribute("aria-live", "polite");
    cardHintEl.style.cssText = "position:fixed;z-index:2;pointer-events:none;text-align:center;font:italic 500 26px/1.15 var(--hand);color:#4a3a28;transition:opacity .6s;opacity:0;text-wrap:balance";
    document.body.appendChild(cardHintEl);
  }
  Object.assign(cardHintEl.style, { left: FR.x + "px", width: FR.w + "px", top: FR.y + FR.h * TUNE.hintY + "px" }); // (upper middle of the card: the white above them)
  if (text) dissolveIn(cardHintEl, text);
  cardHintEl.style.opacity = text ? 1 : 0;
}
// the view's height (no pulling back now: the view stays as it is)
const envCyFor = Z => GROUND_Y - (GROUND_Y - 0.5) / Z;
function resetJaliToEnvironment() { micro.levelLineY = null; micro.exodus = null; micro.lvPan = 0; micro.bridge = null; micro.grassBand = 0; (micro.grass || []).forEach(m => scene.remove(m)); micro.grass = []; micro.grassRoll = null; micro.envTapHint = false; micro.cardHintT = null; cardHint(""); micro.envLevel = false; micro.lineZ = null; micro.envFollowX = null; micro.envPathDone = false; micro.envWhite = 0; micro.envChimed = false; micro.envArchT = -1; micro.envWalker = null; micro.envSplitSeen = false; micro.envZoomGo = false; micro.envZ = 1; micro.envCy = 0.5; micro.envPeople = false; micro.levelN = 0; micro.flood = null; micro.levelWait = 0; micro.ledgeW = null; micro.l2 = { bld: -1, sit: -1, domes: -1, rose: -1 }; micro.lvZ = micro.lvZt = 1; }
function jaliToEnvironmentPress(ev) {
  if ((micro.jStage || 0) >= ENV_PRESSES) return;   // after the arch: taps go to the people (environment-sequence.js)
  micro.jStage = (micro.jStage || 0) + 1; micro.envArchT = 0;
  if (!playSound(CRACK, 0.6)) pop(); buzz([12, 40, 20]);
}
// ---------- 4b. people at the arch ----------
// The environment's people, drawn over the screen shader. The paper world is pinned to the arch (its middle at the foot
// of the doorway, a person PERSON_H of the card tall), so as the view pulls back people stay where they stand. They are
// kept on a band of ground from the jamb to the right of the view.
const envPeopleOn = () => !!micro.envPeople;
// people can be tapped only once the arch has gone out of view; from then on it is a level: the camera stays put on the
// grass path, people keep to it within the view, and nothing is drawn behind it but the white (micro.envLevel)
const envTappable = () => envPeopleOn() && !micro.flood && (micro.envLevel || ((micro.envWhite || 0) >= 1 && (micro.jPan || 0) >= archRect().x + archRect().w + 0.003));
const tileToScreen = (wx, wy) => { const Z = micro.envZ || 1; return [FR.x + ((wx - (micro.jPan || 0) - 0.5) * Z + 0.5) * FR.w, FR.y + ((wy - (micro.envCy || 0.5)) * Z + 0.5) * FR.h]; };
const screenToTile = (sx, sy) => { const Z = micro.envZ || 1; return [(micro.jPan || 0) + 0.5 + ((sx - FR.x) / FR.w - 0.5) / Z, (micro.envCy || 0.5) + ((sy - FR.y) / FR.h - 0.5) / Z]; };
const groundAt = (sx, sy) => floorAt(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1);
const groundOf = (wx, wy) => { const [sx, sy] = tileToScreen(wx, wy); return groundAt(sx, sy); };
function framePeopleAtArch() {
  const R = CFG.people.firstSize, Z = micro.envZ || 1, a = archRect(), want = PERSON_H * Z * FR.h;
  // size: a person PERSON_H of the card tall (at this zoom)
  for (let k = 0; k < 2; k++) {
    const p = toScreen(new THREE.Vector3(0, 0, 0)), q = toScreen(new THREE.Vector3(0, 1, 0)), unit = Math.abs(p[1] - q[1]);
    introZoom *= FIG_H * R * unit / want; fitCamera();
  }
  // place: the paper world's middle at the foot of the doorway
  const g = groundOf(a.x + a.w * 0.7, GROUND_Y - 0.03); if (g) { introCX -= g.x; introCZ -= g.z; fitCamera(); }
  // their ground: a band along the arch's floor, from behind its jamb to the right of the view; once all is white,
  // the whole width of the view and deeper
  // (once it is white, from the doorway on, a way past the right of the view, so they can lead the camera along)
  const wh = (micro.envWhite || 0) >= 1, lv = micro.envLevel;
  const xl = lv ? screenToTile(FR.x + FR.w * 0.03, 0)[0] : wh ? a.x + a.w * DOOR_X : a.x + a.w * 0.21;
  const xr = screenToTile(FR.x + FR.w * 0.97, 0)[0] + (micro.envPathDone && !lv ? 0.5 : 0); // (out of the doorway: room past the view, the camera following; in the level: the view)
  const p0 = groundOf(xl, GROUND_Y - 0.08), p1 = groundOf(xr, GROUND_Y + 0.02);
  if (p0 && p1) Object.assign(BOUNDS, { x0: Math.min(p0.x, p1.x), x1: Math.max(p0.x, p1.x), z0: Math.min(p0.z, p1.z), z1: Math.max(p0.z, p1.z) });
  // a level with ledges (the tops of the green blocks): each one's stretch of ground, and the people kept to them
  const L = lv && levelNow();
  micro.ledgeW = L && L.ledges ? L.ledges.map(l => {
    const a = groundAt(...cardXY(l.u0, l.v)), b = groundAt(...cardXY(l.u1, l.v));
    return a && b ? { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z: (a.z + b.z) / 2 } : null;
  }).filter(Boolean) : null;
  if (micro.ledgeW && micro.ledgeW.length) {
    const W = micro.ledgeW, zs = W.map(l => l.z);
    Object.assign(BOUNDS, { x0: Math.min(...W.map(l => l.x0)), x1: Math.max(...W.map(l => l.x1)), z0: Math.min(...zs) - 0.5, z1: Math.max(...zs) + 0.5 });
  }
  // the birds' sky: the ground under the whole card (in from its sides a little, and well down from its top, as they fly
  // up above the ground they are over)
  const cs = [[0.08, 0.3], [0.92, 0.3], [0.08, 0.95], [0.92, 0.95]].map(([u, v]) => groundAt(FR.x + u * FR.w, FR.y + v * FR.h)).filter(Boolean);
  if (cs.length === 4) Object.assign(SKY_BOUNDS, { x0: Math.min(...cs.map(g => g.x)), x1: Math.max(...cs.map(g => g.x)), z0: Math.min(...cs.map(g => g.z)), z1: Math.max(...cs.map(g => g.z)) });
  // the sun follows them, so the creatures' shadows are worked out wherever they are
  const cx = (BOUNDS.x0 + BOUNDS.x1) / 2, cz = (BOUNDS.z0 + BOUNDS.z1) / 2, half = Math.max(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0) / 2 + 14;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 9, 22, cz - 4); sun.target.updateMatrixWorld();
  const sc = sun.shadow.camera; if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); }
  shadowCatcher.position.set(cx, 0.004, cz); shadowCatcher.scale.set(half * 2.4, half * 2.4, 1);
}
// a person has been popped in two: the first time a bird flies up out of the frame from where they stood (birdFliesOff
// in environment-sequence.js; only if the creatures are on)
function envPersonSplit(o) { if (micro.envSplitSeen) return false; micro.envSplitSeen = true; birdFliesOff(o.x, o.z, o.tile); return CREATURES; } // true: the bird is this split's creature
// the first person: from behind the jamb (hidden by the arch's frame), through the dark of the doorway, and on to the
// right, laying grass from the doorway on; GRASS_PATH past the arch they stop
function startPeopleAtArch() {
  micro.envPeople = true; framePeopleAtArch();
  const a = archRect(), R = CFG.people.firstSize;
  const pts = [[a.x + a.w * 0.27, GROUND_Y - 0.02], [a.x + a.w * 0.74, GROUND_Y - 0.02]].map(([x, y]) => groundOf(x, y));
  if (pts.some(p => !p)) return;
  const o = makeCell(pts[0].x, pts[0].z, R, Math.floor(rnd(0, MAPS.length))); o.onGreen = true;
  o.walking = true; o.walkT = 1e9; o.dir = 1; o.archPath = pts.slice(1); // followed in updatePeopleAtArch
  o.shotT = 0; o.vx = R * PATH_SPEED * 4.2; // flung out of the doorway the moment the camera lands, already at speed
  const ae = groundOf(a.x + a.w * DOOR_X, GROUND_Y - 0.02); // the grass starts at the doorway's edge, where they step out
  o.grassFrom = ae ? ae.x : pts[1].x; o.grassTo = null; o.grassZ = pts[1].z; o.grassN = 0;
  micro.lineZ = pts[1].z; // everyone after keeps to this line
  micro.envWalker = o; // once they stop: the D chime and the white, then the view pulls back (updateJaliToEnvironment)
}
// a creature has died: a person steps out where it fell, the reaction-diffusion ink spreading from their feet
// (the name is from when a death laid a green tile)
function tileFromDeath(c) {
  if (!envPeopleOn()) return;
  const o = makeCell(c.x, c.z, CFG.people.firstSize, c.tile ?? Math.floor(rnd(0, MAPS.length))); o.onGreen = true; o.sx = 0.6; o.sy = 1.4;
  inkAt(c.x, c.z, inkSize(o));
  pop(); buzz([10, 20, 10]);
}
// every frame once they are on: the camera kept pinned, the first one led along their path, everyone kept on their
// ground, and whoever stands inside the doorway (behind the arch's floor line, between its sides) marked to be drawn
// behind the arch's frame
function updatePeopleAtArch(dt) {
  framePeopleAtArch();
  const b = BOUNDS, a = archRect(), [, floorY] = tileToScreen(0, GROUND_Y - 0.006), [ax0] = tileToScreen(a.x, 0), [ax1] = tileToScreen(a.x + a.w, 0);
  for (const o of cells) {
    if (o.launch2) { // launched from the first's split, up onto the jali's top: an arc, smaller as it goes
      const L = o.launch2, e = ease(Math.min(1, (L.t += dt / 0.9)));
      o.x = L.x0 + (L.x1 - L.x0) * e; o.z = L.z0 + (L.z1 - L.z0) * (e + 0.35 * Math.sin(Math.PI * e)); o.R = L.R0 + (L.R1 - L.R0) * e; o.vx = o.vz = 0;
      if (L.t >= 1) { o.launch2 = null; o.ledge = 1; o.onGreen = true; o.walking = true; o.wand = 0; o.dir = 1; o.walkT = rnd(2, 4); pop(); buzz([10, 20, 10]); }
      continue;
    }
    if (o.exit != null && micro.flood && micro.flood.phase === "walk" && micro.bridge) { // crossing: their feet on the bridge's line
      const sx = toScreen(new THREE.Vector3(o.x, 0, o.z))[0], y = bridgeLineY(sx - micro.flood.D), g = y != null && groundAt(sx, y);
      if (g) o.z += (g.z - o.z) * Math.min(1, dt * 8); o.vz = 0;
      continue;
    }
    if (o.archPath) {
      const t = o.archPath[0], dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz);
      if (d < o.R * 0.35) { o.archPath.shift(); if (!o.archPath.length) { o.archPath = null; o.walking = false; o.walkT = rnd(1, 2); } }
      else { // an unhurried walk: their speed eased towards PATH_SPEED along the way; the first shoots out of the doorway
        // with the camera's swing (three times as fast as they come out, easing back over a second)
        if (o.shotT != null) o.shotT += dt;
        const shot = o.shotT != null ? 1 + 3.2 * Math.exp(-o.shotT * 1.6) : 1; // (over four times as fast at first, easing back to a walk)
        const sp = o.R * PATH_SPEED * shot, k = Math.min(1, dt * (o.shotT != null && o.shotT < 0.3 ? 14 : 4));
        o.wand = Math.atan2(dz, dx); o.walking = true; o.walkT = 1e9; o.vx += (dx / d * sp - o.vx) * k; o.vz += (dz / d * sp - o.vz) * k;
      }
    }
    if (o === micro.envWalker && o.grassFrom != null) {
      // stepping out of the jamb: the band rolls out to the right, the D chime, the white (updateJaliToEnvironment)
      if (!micro.grassRoll && o.x > o.grassFrom - o.R * 0.3) { micro.grassRoll = { end: o.grassFrom, z: o.grassZ - o.R * 0.05, w: o.R * 1.9, h: FIG_H * o.R, t: 0 }; micro.envPathDone = true; }
      // then on, GRASS_PATH past the arch, and stop
      if (!o.archPath && o.grassTo == null) { const g = groundOf(a.x + a.w + GRASS_PATH, GROUND_Y - 0.02); if (g) { o.grassTo = g.x; o.archPath = [g]; } }
      if (o.grassTo != null && !o.archPath) o.grassFrom = null;
    }
    // (any part of them, the rolling head too, still over the arch: so they are behind it until wholly clear of it)
    const [fx, fy] = toScreen(new THREE.Vector3(o.x, 0, o.z)), mw = FIG_S * o.R * 0.22;
    const [fl] = toScreen(new THREE.Vector3(o.x - mw, 0, o.z)), [fr] = toScreen(new THREE.Vector3(o.x + mw, 0, o.z));
    const inside = !micro.envLevel && fy < floorY && Math.max(fl, fr) > ax0 && Math.min(fl, fr) < ax1; // (in the level the arch is gone)
    if (inside !== o.inside) { o.inside = inside; for (const m of [...o.figs, ...(o.heads || [])]) { if (inside) m.layers.enable(1); else m.layers.disable(1); } }
    if (o.fusing) continue;
    const pz = pathZ(o.x, o);
    if (pz != null) { // only along the line (or the ledge they are over: stepping down or up to the next), left or right
      o.z = micro.ledgeW ? o.z + (pz - o.z) * Math.min(1, dt * 12) : pz; o.vz = 0;
      if (Math.abs(Math.cos(o.wand)) < 0.99) o.wand = Math.cos(o.wand) >= 0 ? 0 : Math.PI;
    }
    if (o.exit != null || o.exitLeft) continue; // (walking off the card: not held to the view)
    const [bx0, bx1] = xRange(o); // (the view, or their own ledge)
    const m = Math.min(o.R * 0.9, (bx1 - bx0) * 0.3), mz = Math.min(o.R * 0.9, (b.z1 - b.z0) * 0.3);
    if (!o.onGreen) { if (o.x > bx0 + m) o.onGreen = true; else continue; }
    if (micro.envLevel && o.walking && !o.archPath) { const c = Math.cos(o.wand); if ((c > 0 && o.x > bx1 - m * 1.6) || (c < 0 && o.x < bx0 + m * 1.6)) o.wand = c > 0 ? Math.PI : 0; } // at the edge: turn round
    if (o.x < bx0 + m) o.vx += (bx0 + m - o.x) * 14 * dt; if (o.x > bx1 - m) o.vx -= (o.x - bx1 + m) * 14 * dt;
    if (o.z < b.z0 + mz) o.vz += (b.z0 + mz - o.z) * 14 * dt; if (o.z > b.z1 - mz) o.vz -= (o.z - b.z1 + mz) * 14 * dt;
  }
}
// the stretch a person may walk: their own ledge in a level with ledges, otherwise the view
function xRange(o) { const l = micro.ledgeW && o.ledge != null && micro.ledgeW[o.ledge]; return l ? [l.x0, l.x1] : [BOUNDS.x0, BOUNDS.x1]; }
// where along the ground the people keep to: the line past the arch, or in a level with ledges, their own ledge (or,
// if they have none yet, the one under them)
function pathZ(x, o) {
  const W = micro.ledgeW; if (!W || !W.length) return micro.lineZ;
  if (o && o.ledge != null && W[o.ledge]) return W[o.ledge].z;
  let best = W[0], bd = 1e9;
  for (const l of W) { const d = x < l.x0 ? l.x0 - x : x > l.x1 ? x - l.x1 : 0; if (d < bd) { bd = d; best = l; } }
  return best.z;
}
// drawn in layers, inside the card: the screen shader (with the whole arch); whoever is inside the doorway; the arch's
// frame over them, so whoever is behind a jamb is hidden by it; then the rest of the paper world, without its ground
const frontScene = new THREE.Scene(), frontCam = new THREE.OrthographicCamera(0, 1, 0, -1, -1, 1);
// archfront.png is the frame and, left of it, the whole of the arch (its inlaid side panel too), so no part of someone
// behind it shows through; once it turns white, that side panel's darks go white as in the screen shader
const ARCH_SIDE = 0.185; // the side panel: this much of the arch's width from its left edge
const archFront = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  uniforms: { map: { value: ARCH_FRONT_TEX }, white: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D map; uniform float white; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(map, vUv);
      if (vUv.x < ${ARCH_SIDE}) t.rgb = mix(t.rgb, mix(vec3(0.985, 0.98, 0.97), t.rgb, smoothstep(0.07, 0.24, dot(t.rgb, vec3(0.3, 0.59, 0.11)))), white);
      gl_FragColor = t;
    }` }));
frontScene.add(archFront);
const panSave = new THREE.Matrix4(), panM = new THREE.Matrix4();
// the bridge: a band of the green tiles (as the grass band's panels, each a touch lighter or darker) from under this level's
// grass to the next level's first block, its top following the walkers' line up (bridgeLineY); dx: where the next level
// is drawn now
const BRIDGE_N = 32, bridgeGeo = new THREE.BufferGeometry();
bridgeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BRIDGE_N + 1) * 2 * 3), 3));
bridgeGeo.setAttribute("tile", new THREE.BufferAttribute(new Float32Array((BRIDGE_N + 1) * 2 * 2), 2));
{ const ix = []; for (let i = 0; i < BRIDGE_N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bridgeGeo.setIndex(ix); }
const bridgeMesh = new THREE.Mesh(bridgeGeo, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { map: { value: GRASS_TEX } },
  vertexShader: "attribute vec2 tile; varying vec2 vT; void main() { vT = tile; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D map; varying vec2 vT;
    float hash(float p) { return fract(sin(p * 127.1) * 43758.5453); }
    void main() { float id = floor(vT.x); vec3 c = texture2D(map, vec2(fract(vT.x), clamp(vT.y, 0.0, 1.0))).rgb; gl_FragColor = vec4(c * (0.95 + 0.08 * hash(id)), 1.0); }` }));
bridgeMesh.frustumCulled = false; const bridgeScene = new THREE.Scene(); bridgeScene.add(bridgeMesh);
function drawBridge(dx) {
  const B = micro.bridge, band = micro.grassBand || FR.h * 0.06, x0 = B.xa - FR.w * 0.7, x1 = B.xb + band * 0.5, tw = band * 1.9 / 0.88, bot = FR.y + FR.h * 1.05;
  const pos = bridgeGeo.attributes.position.array, tl = bridgeGeo.attributes.tile.array;
  for (let i = 0; i <= BRIDGE_N; i++) {
    const x = x0 + (x1 - x0) * i / BRIDGE_N, top = bridgeLineY(x) - band;
    pos.set([x + dx, -top, 0, x + dx, -bot, 0], i * 6); tl.set([(x - x0) / tw, 0, (x - x0) / tw, (bot - top) / (band / 0.88 * 1.6)], i * 4);
  }
  bridgeGeo.attributes.position.needsUpdate = true; bridgeGeo.attributes.tile.needsUpdate = true;
  renderer.render(bridgeScene, frontCam);
}
const LEVEL_BG = new THREE.Color(0xfbfaf7), PAGE_BG = new THREE.Color(0x8a8a8a), keepClear = new THREE.Color();
function renderPeopleOnTiles() {
  renderer.setRenderTarget(null); renderer.autoClear = true;
  if (micro.envLevel) { // the level: no screen shader at all, only the page round the card and the white inside it
    renderer.getClearColor(keepClear); renderer.setClearColor(PAGE_BG); renderer.clear();
    renderer.setScissorTest(true); renderer.setScissor(FR.x, innerHeight - FR.y - FR.h, FR.w, FR.h); renderer.setClearColor(LEVEL_BG); renderer.clear();
    renderer.setScissorTest(false); renderer.setClearColor(keepClear);
  } else { renderer.clear(); layerMicro(); }
  const bg = scene.background; scene.background = null; floor.visible = false; shadowCatcher.visible = true; // creature shadows on the ground
  renderer.autoClear = false; renderer.clearDepth();
  renderer.setScissorTest(true); renderer.setScissor(FR.x, innerHeight - FR.y - FR.h, FR.w, FR.h);
  // the grass is drawn first of all, so no one is ever behind it: then whoever is inside the doorway, then the arch's
  // frame, then everyone else
  const P = panNow(); // (crossing to the next level: the camera moved right this far: everything drawn that much to the left)
  if (P) { panSave.copy(camera.projectionMatrix); camera.projectionMatrix.premultiply(panM.makeTranslation(-2 * P / innerWidth, 0, 0)); }
  Object.assign(frontCam, { left: P, right: innerWidth + P, top: 0, bottom: -innerHeight }); frontCam.updateProjectionMatrix();
  if (micro.envLevel) drawLevelBackdrop(); // the level's own scenery (level 2's green blocks and jali), behind everything
  const fl = micro.flood;
  if (fl && fl.phase === "walk") drawLevelBackdrop(LEVELS[fl.n1], startZoom(fl.n1), fl.D); // the next level, waiting to the right
  if (micro.bridge && micro.envLevel) drawBridge(fl && fl.phase === "walk" ? fl.D : 0); // the green bridge between them
  const inside = cells.filter(o => o.inside).flatMap(o => [...o.figs, ...(o.heads || [])]);
  (micro.grass || []).forEach(m => m.layers.enable(1));
  camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0); renderer.clearDepth();
  (micro.grass || []).forEach(m => { m.userData.vis = m.visible; m.visible = false; });
  // the arch's frame, in screen pixels (y down)
  const a = archRect(), [x0, y0] = tileToScreen(a.x, ARCH_FRONT_TOP), [x1, y1] = tileToScreen(a.x + a.w, 1);
  Object.assign(frontCam, { left: P, right: innerWidth + P, top: 0, bottom: -innerHeight }); frontCam.updateProjectionMatrix();
  archFront.position.set((x0 + x1) / 2, -(y0 + y1) / 2, 0); archFront.scale.set(x1 - x0, y1 - y0, 1);
  archFront.material.uniforms.white.value = micro.envWhite || 0;
  if (!micro.envLevel) renderer.render(frontScene, frontCam); // (in the level the arch is gone)
  // everything else: the ink and the buildings (without the people), then the people over all of it, those inside the
  // doorway already drawn
  const shown = inside.filter(m => m.visible); shown.forEach(m => { m.visible = false; });
  const ppl = cells.flatMap(o => [...o.figs, ...(o.heads || [])]).filter(m => m.visible); ppl.forEach(m => { m.visible = false; });
  renderer.render(scene, camera);
  if (micro.envLevel && levelNow().script === "l2") drawLevel2(); // level 2's ruins, domes and sitting person: over the ink, under the people
  ppl.forEach(m => { m.visible = true; });
  renderer.clearDepth(); camera.layers.set(2); renderer.render(scene, camera); camera.layers.set(0);
  shown.forEach(m => { m.visible = true; });
  (micro.grass || []).forEach(m => { m.visible = m.userData.vis !== false; });
  renderer.setScissorTest(false); renderer.autoClear = true; floor.visible = true; shadowCatcher.visible = false; scene.background = bg;
  if (P) camera.projectionMatrix.copy(panSave);
}

// ---------- 4c. Level → level ----------
// Once a level's buildings are all up and whole (and the last person has walked out), a moment on green tiles stack up
// over the card from the grass band until it is all tiled. Under them the level is cleared and the next one set up
// (LEVELS, environment-sequence.js); then the tiled card shrinks into the next level's first green block, becoming that
// one block, and one person walks in along the first ledge
const FLOOD_WAIT = TUNE.floodWait; // (a fallback: the crossing normally starts as the last building's person comes out)
// THE CROSSING: the camera follows one across into the next level: the newest person (the one who
// walked out of the last building) walks off to the right and the camera goes with them (locked on the one in front, LEVEL_LOCK of the card across), the walker keeping their size (no pulling back to the next
// level's size); the next level is drawn all along, waiting to the right, and a band of the green tiles bridges
// the ground between, level with both. Once they are all over, the level changes under them
// (nothing on screen jumps) and the camera carries on until the next level is where it starts. (false: the green tiles)
const LEVEL_LOCK = 0.6, LEVEL_GAP = 0.4; // LEVEL_GAP: the bridge's length, of the card's width
// a place in level L's first view at zoom k (as cardXY, for a level not yet showing)
function cardXYL(L, k, u, v) { const wide = L.script ? FR.h * 4 / 3 : FR.w; return [FR.x + FR.w / 2 + (u - 0.5) * k * wide, FR.y + (GROUND_Y + (v - GROUND_Y) * k + levelDy(L, k)) * FR.h]; }
// a level with its own picture (level 2) sits so its first ledge is on the same line as the ground before it (the line the
// people walk along after the arch, at that level's size): so they walk straight on into it, and its blocks go on down
// past the card's foot (flush with the ground), in card heights
function levelDy(L, k) { if (!L.script || !L.ledges) return 0; const Z = (L.zoom || 1) * k; return (micro.levelLineY ?? (GROUND_Y - 0.02 * Z)) - (GROUND_Y + (L.ledges[0].v - GROUND_Y) * k); } // (micro.levelLineY: the line they walked in on, in card heights)
const panNow = () => micro.lvPan || 0;   // how far the camera has moved right of the level's own view, in screen pixels
// the bridge (in the next level's own screen pixels): where its line is at x (the walkers' feet): level with both
function bridgeLineY(x) { const B = micro.bridge; return B ? B.y1 : null; } // (straight: the next level is set to the same line, levelDy)
function levelDone() {
  return levelFull() && !fusions.length && levelBuilt().every(r => !r.arrive && !(r.queue && r.queue.length));
}
// the view pulling back (a building's zoom, in the editor): each a step further, eased; the level's ground line stays put
// and everything shrinks towards the middle of it (the world with the camera; the level's own pieces with cardXY)
const ZOOM_STEP = 0.72;
function zoomOut() { micro.lvZt = (micro.lvZt || 1) * ZOOM_STEP; }
// a place in the level's first view (u across, v down, as the editor gives it) to where it is on the screen now
// (level 2's u is across its 4:3 postcard, whatever the card's shape: on a phone's upright card it is centred, and wider)
function cardXY(u, v) {
  const k = micro.envLevel ? (micro.lvZ || 1) : 1, wide = micro.envLevel && levelNow().script ? FR.h * 4 / 3 : FR.w;
  return [FR.x + FR.w / 2 + (u - 0.5) * k * wide, FR.y + (GROUND_Y + (v - GROUND_Y) * k + (micro.envLevel ? levelDy(levelNow(), k) : 0)) * FR.h];
}
function updateLevels(dt) {
  if (!micro.envLevel) return;
  micro.lvZ = (micro.lvZ || 1) + ((micro.lvZt || 1) - (micro.lvZ || 1)) * (1 - Math.exp(-dt * 1.2));
  micro.envZ = (levelNow().zoom || 1) * micro.lvZ;
  const f = micro.flood;
  if (levelNow().script === "l2") updateLevel2(dt);
  if (!f) {
    if ((micro.levelN || 0) + 1 < LEVELS.length && levelDone()) { if ((micro.levelWait = (micro.levelWait || 0) + dt) > FLOOD_WAIT) startFlood(); }
    else micro.levelWait = 0;
    return;
  }
  f.t += dt;
  if (f.phase === "walk") { // following them over: the camera locked on the one in front
    const ws = cells.filter(o => o.exit != null), B = micro.bridge;
    if (!micro.grassBand && micro.grass && micro.grass.length) { const v = new THREE.Vector3(0, 0.88, 0).applyMatrix4(micro.grass[0].matrix); micro.grassBand = Math.max(4, B.y1 - toScreen(v)[1]); }
    B.y1 = tileToScreen(0, GROUND_Y - 0.02)[1];
    const sxu = o => toScreen(new THREE.Vector3(o.x, 0, o.z))[0];
    const lead = ws.reduce((a, b) => (!a || b.x > a.x ? b : a), null);
    if (lead) micro.lvPan = Math.max(panNow(), sxu(lead) - (FR.x + FR.w * LEVEL_LOCK));
    micro.levelLineY = (B.y1 - FR.y) / FR.h;
    if (!ws.length || ws.every(o => sxu(o) - f.D > B.xb + FR.w * 0.01) || f.t > 18) { crossOver(ws); f.phase = "pan"; f.t = 0; }
    return;
  }
  if (f.phase === "pan") { // over: the camera carries on until the level is where it starts
    const lead = f.lead && cells.includes(f.lead) ? f.lead : null;
    const want = lead ? toScreen(new THREE.Vector3(lead.x, 0, lead.z))[0] - (FR.x + FR.w * LEVEL_LOCK) : -Infinity;
    micro.lvPan = Math.min(0, Math.max(panNow() + FR.w * dt * 0.8, want)); // (with them, and never slower than this: it always arrives)
    if (panNow() > -1 || f.t > 12) { micro.lvPan = 0; micro.flood = null; for (const o of cells) if (o.panIn) { o.panIn = false; o.walkT = rnd(1, 3); } }
    return;
  }
}
function startFlood(who) { // (who: the one to follow across; else the newest)
  { // only the one walks on; the rest stay behind
    const n1 = (micro.levelN || 0) + 1, L2 = LEVELS[n1], k2 = startZoom(n1), l0 = L2.ledges && L2.ledges[0];
    const xb = cardXYL(L2, k2, L2.blocks ? L2.blocks[0].u0 : 0.25, 1)[0], D = FR.x + FR.w - (xb - FR.w * LEVEL_GAP);
    micro.bridge = { xa: xb - FR.w * LEVEL_GAP, xb, y1: tileToScreen(0, GROUND_Y - 0.02)[1], y2: l0 ? cardXYL(L2, k2, l0.u0, l0.v)[1] : FR.y + GROUND_Y * FR.h };
    micro.flood = { phase: "walk", t: 0, D, n1, R2: CFG.people.firstSize * ((l0 && l0.size) || 1) }; clearTalk();
    micro.levelLineY = (micro.bridge.y1 - FR.y) / FR.h; // (the next level set to this line: levelDy)
    // only the newest goes on (the one who walked out of the last building); the rest stay behind as the camera leaves
    const next = who && cells.includes(who) ? who : cells.filter(o => !o.fusing).reduce((a, b) => (!a || (b.ord ?? 0) > (a.ord ?? 0) ? b : a), null);
    if (next) { next.exit = 0; next.shotT = 0; next.vx = Math.max(next.vx || 0, next.R * PATH_SPEED * 4); } // (shot out, as the arch does them)
  }
}
// over the bridge: the level changes under the walkers, each put down where they are on screen, on the new level's first
// ledge, walking on
function crossOver(ws) {
  const f = micro.flood, P = panNow(), Z1 = micro.envZ || 1, at = ws.map(o => ({ x: toScreen(new THREE.Vector3(o.x, 0, o.z))[0] - f.D, R: o.R, tile: o.tile, headK: o.headK, lead: false }));
  if (at.length) at.reduce((a, b) => (b.x > a.x ? b : a)).lead = true;
  nextLevel("pan"); micro.lvPan = P - f.D;
  const L = levelNow(), l = micro.ledgeW && micro.ledgeW[0], L0 = L.ledges && L.ledges[0];
  for (const a of at) {
    const y = L0 ? cardXY(L0.u0, L0.v)[1] : bridgeLineY(a.x), g = groundAt(a.x, y); if (!g) continue;
    const o = makeCell(g.x, l ? l.z : g.z, a.R * Z1 / (micro.envZ || 1), a.tile ?? Math.floor(rnd(0, MAPS.length))); // (the same person: their own head) // (the same size on the screen as they were: not scaled)
    Object.assign(o, { onGreen: !l || g.x >= l.x0, walking: true, wand: 0, dir: 1, walkT: 1e9, ledge: l ? 0 : undefined, panIn: true }); o.vx = o.R * PATH_SPEED * 1.4;
    if (a.headK != null) { o.headK = a.headK; for (const m of o.heads || []) m.material = headMatOf(o); }
    if (a.lead) f.lead = o;
  }
  if (!at.length) personOn(0, 0.02, 0);
}
function nextLevel(walkIn = false) {
  for (const o of [...cells]) disposeCell(o);
  fusions.length = 0; clearStains(); clearInk(); clearTalk();
  (micro.grass || []).forEach(m => scene.remove(m)); micro.grass = []; micro.grassRoll = null;
  micro.levelN = (micro.levelN || 0) + 1; micro.levelWait = 0; micro.envWalker = null; micro.lineZ = null;
  micro.lvZ = micro.lvZt = startZoom(micro.levelN); const L = levelNow(); micro.envZ = (L.zoom || 1) * micro.lvZ; micro.envCy = envCyFor(micro.envZ);
  for (let k = 0; k < 3; k++) framePeopleAtArch(); // (the new zoom, and the ledges)
  micro.l2 = { bld: -1, sit: -1, domes: -1, rose: -1 };
  // one person on each ledge (level 2: one on the upper green block, one on the lower), or one at the left
  const ls = micro.ledgeW && micro.ledgeW.length ? micro.ledgeW : [null];
  if (!walkIn) ls.forEach((l, i) => personOn(i, l ? 0.55 - 0.15 * i : 0.15, i ? Math.PI : 0)); // ("pan": crossOver puts the walkers down; the one on the jali comes when the first splits)
}
// START_LEVEL: 2 to play only level 2 (every start, start over and the end go straight there); 1 for the whole piece.
// index.html#level2 (the editor's "play level 2 only") does the same without changing it here
const START_LEVEL = 1;
const level2Only = () => START_LEVEL === 2 || location.hash === "#level2";
function restart() { if (level2Only()) startLevel2(); else reset(); }
// straight into level 2: as if the piece had come all the way there
function startLevel2() { toLevel1State(); nextLevel(); }
// as if the piece had come all the way to the level after the arch (the first person not there yet)
function toLevel1State() {
  reset(); hint("");
  Object.assign(micro, { jaliT: 30, jStage: ENV_PRESSES, grayT: 5, envArchT: 30, envPeople: true, envWhite: 1, envPathDone: true, envChimed: true, envLevel: true, cardHintT: 99 });
  const a = archRect(); micro.jPan = a.x + a.w + 0.2; micro.envFollowX = micro.jPan + TUNE.followLead; micro.lvZ = micro.lvZt = startZoom(0);
}
// straight to a point in the sequences (index.html#at=…, for the sequence editor's preview): jali1…jali7 (after that
// many presses), arch (press 8), tiles (into level 2), level2, end (the domes coming down)
function jumpTo(at) {
  hint("");
  if (/^jali\d$|^arch$/.test(at)) {
    micro.forceGray = true; micro.grayT = 5; micro.jaliT = 6; micro.jStage = at === "arch" ? ENV_PRESSES : +at.slice(4);
    if (at === "arch") micro.envArchT = 0;
    if (micro.jStage > 4 && micro.jStage < ENV_PRESSES) { micro.jVelT = micro.jVel = JALI_GO.start + JALI_GO.add * (micro.jStage - 5); micro.jStage = 5; micro.jPan = 0; } // (moving on, as if pressed that many times)
  } else if (at === "tiles") { toLevel1State(); personOn(0, 0.4); startFlood(); }
  else if (at === "level2") startLevel2();
  else if (at === "end") { startLevel2(); const s = micro.l2; s.bld = 99; s.sit = 99; s.zr = s.zs = true; }
}
function personOn(i, along, wand = 0) {
  const l = micro.ledgeW && micro.ledgeW[i], g = l ? { x: l.x0 + (l.x1 - l.x0) * along, z: l.z } : groundOf(screenToTile(FR.x + FR.w * along, 0)[0], GROUND_Y - 0.02);
  if (!g) return null;
  const L = levelNow().ledges, size = (L && L[i] && L[i].size) || 1; // (nearer lines: bigger people)
  const o = makeCell(g.x, g.z, CFG.people.firstSize * size, Math.floor(rnd(0, MAPS.length)));
  Object.assign(o, { onGreen: true, walking: true, wand, dir: wand ? -1 : 1, walkT: rnd(3, 5), ledge: l ? i : undefined });
  return o;
}
// the level's scenery, in the card's own pixels: each block from its top (v) down to the card's foot, its picture
// cropped to fill it (never stretched)
const backScene = new THREE.Scene(), backTex = {};
const BACK_VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const BACK_FS = "uniform sampler2D map; uniform vec2 sc, off; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, off + (vUv - 0.5) * sc + 0.5).rgb, 1.0); }";
const backScenes = new Map();
function drawLevelBackdrop(L = levelNow(), k = null, dx = 0) { // (L, k, dx: another level, at its zoom, dx pixels right: the next one, waiting)
  if (!L.blocks) return;
  let backScene = backScenes.get(L);
  if (!backScene) {
    backScene = new THREE.Scene(); backScenes.set(L, backScene);
    for (const b of L.blocks) {
      const tex = backTex[b.map] || (backTex[b.map] = new THREE.TextureLoader().load(b.map));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, sc: { value: new THREE.Vector2(1, 1) }, off: { value: new THREE.Vector2() } }, vertexShader: BACK_VS, fragmentShader: BACK_FS, depthTest: false, depthWrite: false }));
      m.userData.b = b; backScene.add(m);
    }
  }
  for (const m of backScene.children) {
    const at = (u, v) => { const p = k == null ? cardXY(u, v) : cardXYL(L, k, u, v); p[0] += dx; return p; };
    const b = m.userData.b, [x0, y0] = at(b.u0, b.v), [x1, y1] = at(b.u1, 1);
    m.position.set((x0 + x1) / 2, -(y0 + y1) / 2, 0); m.scale.set(x1 - x0, y1 - y0, 1);
    const im = m.material.uniforms.map.value.image, ta = im && im.width ? im.width / im.height : 1, ba = (x1 - x0) / (y1 - y0), u = m.material.uniforms;
    if (ba > ta) u.sc.value.set(1, ta / ba); else u.sc.value.set(ba / ta, 1);
    u.off.value.set(ba > ta ? 0 : (b.off - 0.5) * (1 - ba / ta), ba > ta ? (b.off - 0.5) * (1 - ta / ba) : 0);
  }
  renderer.render(backScene, frontCam);
}
// every frame while the tissue is up: the arch; the first person stepping out; the pull-back once they stop; the D chime
// and the white once one is popped
function updateJaliToEnvironment(dt, u) {
  const a = archRect(); u.archR.value.set(a.x, a.w);
  if (micro.envArchT >= 0) micro.envArchT += dt;
  // the arch is in place and the camera has arrived: a moment on, the first person steps out
  if (!micro.envPeople && micro.envArchT >= TUNE.archDelay) startPeopleAtArch(); // (the moment the camera lands at the arch: they are flung out by it)
  // the first person steps out of the jamb (or is popped first): the D chime and the white
  const Wk = micro.envWalker; if (micro.envPeople && !micro.envPathDone && Wk && !cells.includes(Wk)) micro.envPathDone = true;
  if (micro.envPathDone) {
    if (!micro.envChimed) { micro.envChimed = true; chimeFirst(); }
    micro.envWhite = Math.min(1, (micro.envWhite || 0) + dt / TUNE.whiteT);
  }
  // once it is white the camera follows the first person out (the arch going out of view), then the people along the line
  const W = micro.envWalker, xOf = o => screenToTile(...toScreen(new THREE.Vector3(o.x, 0, o.z)))[0];
  if (!micro.envLevel && micro.envPathDone && W && cells.includes(W) && W.archPath) micro.envFollowX = xOf(W);
  // the arch out of view: the level starts, the camera locked where it is
  if (envTappable() && !micro.envLevel) { micro.envLevel = true; micro.envFollowX = (micro.jPan || 0) + TUNE.followLead; micro.lvZ = 1; micro.lvZt = startZoom(0); } // (a phone: the view eases back to where level 1 starts)
  // as the first person walks out of the arch into the white: what to do, written in the white space of the card
  if (micro.envPathDone && (micro.envWhite || 0) > 0.8 && micro.cardHintT == null) micro.cardHintT = -1e-6; // (just before 0, so the first line, at 0, is shown)
  if (micro.cardHintT != null) { const t0 = micro.cardHintT, t1 = (micro.cardHintT += dt); CARD_HINTS.forEach(([at, text]) => { if (t0 < at && t1 >= at) cardHint(text); }); }
  rollGrass(dt); updateLevels(dt);
  micro.envCy = envCyFor(micro.envZ || 1);
  u.envWhite.value = smooth(micro.envWhite || 0); u.envView.value.set(micro.envZ || 1, micro.envCy);
  if (micro.envPeople) updatePeopleAtArch(dt);
  for (const m of micro.grass || []) if (m.userData.t < 1) { m.userData.t = Math.min(1, m.userData.t + dt / 0.3); placeGrass(m, ease(m.userData.t)); } // growing into place
}

// ---------- their parts of the screen shader (put together in shader.js) ----------
const TRANSITION_UNIFORMS = {
  gray: { value: 0 },
  rev: { value: new THREE.Vector4() },
  dissolve: { value: -1 },
  archFull: { value: ARCH_TEX },
  archFrontT: { value: ARCH_FRONT_TEX },
  archR: { value: new THREE.Vector2() },
  envWhite: { value: 0 },
  envView: { value: new THREE.Vector2(1, 0.5) },
};
const GLSL_TO_ENV_FRONT = `    // a reaction-diffusion front: from its own starting place it spreads across the screen; just ahead of it the new
    // picture comes through only along the pattern's fingers, and the pattern's contour is inked at the edge
    vec3 front(vec2 sp, float pr, float sd){
      if (pr <= 0.0) return vec3(0.0);
      if (pr >= 1.0) return vec3(1.0, 0.0, 0.0);
      vec2 o = res * vec2(0.5 + 0.32 * sin(sd * 2.1), 0.5 + 0.32 * cos(sd * 1.7));
      float d = length(sp - o) / length(res) + (vnoise(sp / 110.0 + sd) - 0.5) * 0.22 + (vnoise(sp / 30.0 + sd * 2.0) - 0.5) * 0.06;
      float f = pr * 1.42 - 0.16;
      vec2 q = sp / (tile * 0.45) + sd * 0.37;
      float rd = lines(q, 0.5), iso = lines(q, 0.44) - lines(q, 0.56);
      float ahead = smoothstep(f + 0.2, f + 0.02, d);
      float m = max(smoothstep(f + 0.015, f - 0.03, d), rd * ahead);
      float band = ahead * smoothstep(f - 0.08, f + 0.01, d);
      return vec3(m, iso * band, band);
    }`;
const GLSL_TO_ENV_REVEAL = `      if (mode == 1 && rev.w > 0.0) {
        vec3 f4 = front(sp, rev.w, 3.9);
        a = max(a * (1.0 - f4.x), f4.y * 0.85); c = mix(c, INK, f4.y);         // and at last the green page beneath
      }
      if (dissolve > -0.5) {
        float n2 = vnoise(sp / 170.0 + seed) * 0.5 + vnoise(sp / 60.0 + seed * 1.7) * 0.3 + vnoise(sp / 16.0) * 0.2;
        float b = smoothstep(dissolve - 0.35, dissolve + 0.35, n2);
        c = mix(mapAt(sp) * (0.96 + 0.08 * n2), c, b);
      }`;
const GLSL_CELLS_TO_JALI_GREY = `      if (!(jaliT > 0.0 && jStage > 3.5)) c = mix(c, mix(mix(vec3(0.78), vec3(${CELL_WALL.line.map(v => v.toFixed(3)).join(", ")}), cellLine), mix(vec3(0.075), vec3(0.6), cellDot), cellIn), gray); // at the end: the space between the cells fades to the jali's stone, the cells (now straight-sided, CELL_WALL in cell-sequence.js) to the dark of its openings`;
const GLSL_JALI_TO_ENV = `      if (jaliT > 0.0 && jStage > 4.5) {
        // the arch, straight after the end of the jali picture, as tall as the card, black beyond it: there all along, so it comes
        // into view as the camera moves along the jali (from press 5), not only once the camera gets there. When the first
        // person steps out, the black turns white: the jali's holes and the doorway go white, the carving stays
        float Z = envView.x;
        vec2 q = (sp - win.xy) / win.zw;                                        // 0..1 across the card, y down
        float inCard = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        float wx = jPan + 0.5 + (q.x - 0.5) / Z;                                // in card widths from the jali card's left edge
        float wy = envView.y + (q.y - 0.5) / Z;                                 // in card heights from the card's top
        float ax = archR.x, aw = archR.y;
        const vec3 WH = vec3(0.985, 0.98, 0.97);
        if (wx >= ax) c = mix(c, vec3(0.02, 0.016, 0.015), inCard);
        vec3 w = WH;                                                            // what it becomes once white
        if (wx < ax) w = mix(mix(WH, c, smoothstep(0.07, 0.24, dot(c, vec3(0.3, 0.59, 0.11)))), c, jSeam);   // the jali, its holes gone white (its seams kept)
        if (wx >= ax && wx < ax + aw && wy >= 0.0 && wy <= 1.0) {
          vec2 au = vec2((wx - ax) / aw, 1.0 - wy);
          // sampled at a level of detail worked out here (the photo's 1491px over the card's height), not from the pixels
          // beside it, which outside the arch are something else and drew a thin line down its edge
          float lodA = log2(max(1e-3, 1491.0 * Z / (win.w * dpr)));
          vec3 full = texture2DLodEXT(archFull, au, lodA).rgb; c = mix(c, full, inCard);
          float fy = (wy - ${ARCH_FRONT_TOP.toFixed(4)}) / (1.0 - ${ARCH_FRONT_TOP.toFixed(4)});
          vec4 fr = fy >= 0.0 ? texture2DLodEXT(archFrontT, vec2(au.x, 1.0 - fy), lodA) : vec4(full, smoothstep(0.07, 0.24, dot(full, vec3(0.3, 0.59, 0.11))));
          // its frame as it is, and the rest of the photo (the inlaid side panels) with its darks gone white, the doorway too
          w = mix(mix(WH, full, smoothstep(0.07, 0.24, dot(full, vec3(0.3, 0.59, 0.11)))), fr.rgb, au.x < ${ARCH_SIDE} ? 0.0 : fr.a);
        }
        c = mix(c, w, envWhite * inCard);
      }`;

// ---------- 4d. Level 2 (Postcard v2.3) ----------
// One person on the main line along the foot of the green blocks, one on the top of the jali, each keeping to their own.
// Four meeting on the main line raise the ruins, without their domes, piece after piece (and no one more comes on that
// line); two meeting on the jali bring the person sitting on it with their balloons. Once both are there, the domes come down on balloons, slowly, one after
// another: the left one, then the right one, then the jhumka in the middle. Each balloon pops a moment after its dome
// lands, all but the last (the jhumka's, on the tallest tower): the camera zooms into that one, bringing it to the
// middle of the card, and there it pops: the card goes black at once and the start (the map cell) opens out from the
// middle, quickly. All of it drawn in
// the card's own pixels, from the postcard's (L2)
const L2_RISE = TUNE.l2Rise, L2_EVERY = TUNE.l2Every, L2_FALL = TUNE.l2Fall, L2_STAGGER = TUNE.l2Stagger, L2_POP_AFTER = TUNE.l2PopAfter, L2_ZOOM = TUNE.l2Zoom;
const BALLOON_BODY = [85, 46, 82]; // its skin's colour; its body's middle and width in its picture
function level2Merge(f) {
  const ledge = f.cells[0] && f.cells[0].ledge, s = micro.l2;
  if (ledge === 0 && s.bld < 0) { s.bld = 0; s.rose = -1; }
  else if (ledge === 1 && s.sit < 0) { s.sit = 0; pop(); }
  else return;
  // (no one new comes on the jali's top once its two have met)
}
function updateLevel2(dt) {
  const s = micro.l2; if (!s) return;
  if (s.bld >= 0) {
    s.bld += dt;
    const i = L2_EVERY > 0 ? Math.floor(s.bld / L2_EVERY) : 0; if (i > s.rose && i < L2.bld.length) { s.rose = i; rumble(); } // (L2_EVERY 0: all its pieces at once, one rumble)
  }
  if (s.sit >= 0) s.sit += dt;
  const built = s.bld >= (L2.bld.length - 1) * L2_EVERY + L2_RISE;
  if (built && !s.zr) { s.zr = true; if (l2Item("ruins").zoom) zoomOut(); } // (the view pulls back once each is there, if it is to)
  if (s.sit > 1.2 && !s.zs) { s.zs = true; if (l2Item("sit").zoom) zoomOut(); }
  if (s.domes < 0 && built && s.sit > 1.6) s.domes = 0;
  if (s.domes >= 0) {
    s.domes += dt; s.popped = s.popped || [];
    const n = L2.domes.length;
    L2.domes.forEach((d, i) => { // landed, and a moment on: its balloon pops (the last: the view zooms into it instead)
      if (s.popped[i] == null && s.domes - i * L2_STAGGER >= L2_FALL + L2_POP_AFTER) {
        if (i < n - 1) { s.popped[i] = s.domes; pop(); buzz([10, 20]); } else if (s.zoomT == null) s.zoomT = 0;
      }
    });
    if (s.endAt != null && !s.ended && s.domes >= s.endAt) { s.ended = true; pop(); buzz([20, 40, 60]); renderer.domElement.style.transform = renderer.domElement.style.clipPath = ""; splatToStart(); } // (its balloon popped by a tap: down, and the end)
    if (s.zoomT != null && !s.ended) {
      s.zoomT += dt;
      // the camera zooms into the balloon, where it is: the whole picture scaled up about it, kept to the card
      // the camera zooms into the balloon, bringing it to the middle of the card as it goes; there it pops
      if (s.bodyAt) s.zoomAt = s.bodyAt; // (following the balloon wherever it is, so it ends right in the middle)
      const [bx, by, d0] = s.zoomAt || (s.zoomAt = [FR.x + FR.w / 2, FR.y + FR.h / 2, 40]), e = smooth(Math.min(1, s.zoomT / L2_ZOOM));
      const z = Math.exp(Math.log(Math.max(1, TUNE.zoomSize * FR.h / d0)) * e), cvEl = renderer.domElement;
      const tx = (FR.x + FR.w / 2 - bx) * e, ty = (FR.y + FR.h / 2 - by) * e, L = p => p; // (the whole picture, kept to the card)
      cvEl.style.transformOrigin = `${bx}px ${by}px`; cvEl.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
      const lx = X => bx + (X - bx - tx) / z, ly = Y => by + (Y - by - ty) / z; // a point on the screen, in the picture's own place
      cvEl.style.clipPath = `inset(${ly(FR.y)}px ${innerWidth - lx(FR.x + FR.w)}px ${innerHeight - ly(FR.y + FR.h)}px ${lx(FR.x)}px)`;
      if (e >= 1) { s.ended = true; cvEl.style.transform = cvEl.style.clipPath = ""; pop(); buzz([20, 40, 60]); splatToStart(); } // (in the middle: it pops)
    }
  }
}
// the end: the balloon pops, and all at once the card is black; the piece has started over under it (as "start over"
// does), and the map cell shows itself quickly through a ragged opening in the black
function splatToStart() {
  const cv = document.createElement("canvas"), c = cv.getContext("2d");
  cv.style.cssText = "position:fixed;z-index:1;pointer-events:none"; document.body.appendChild(cv);
  const N = 150, ph = [rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)], jag = Array.from({ length: N }, () => rnd(-1, 1)), fib = Array.from({ length: N }, () => rnd(0.5, 1.6));
  const edge = (a, i, hr, out) => hr * (1 + 0.16 * Math.sin(2 * a + ph[0]) + 0.09 * Math.sin(5 * a + ph[1]) + 0.05 * Math.sin(11 * a + ph[2]) + 0.035 * jag[i]) + out * fib[i];
  const path = (cx, cy, hr, out) => { c.beginPath(); for (let i = 0; i <= N; i++) { const k = i % N, a = k / N * TAU, r = edge(a, k, hr, out); if (i) c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9); else c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9); } c.closePath(); };
  const t0 = performance.now(); restart();
  const tick = now => {
    const t = (now - t0) / 1000, dp = Math.min(2, devicePixelRatio || 1), W = FR.w, H = FR.h, R = Math.hypot(W, H);
    cv.width = Math.round(W * dp); cv.height = Math.round(H * dp);
    Object.assign(cv.style, { left: FR.x + "px", top: FR.y + "px", width: W + "px", height: H + "px" });
    c.setTransform(dp, 0, 0, dp, 0, 0);
    c.fillStyle = "#050403"; c.fillRect(0, 0, W, H);                              // black, at once
    const k = t < 0.12 ? 0 : ease(Math.min(1, (t - 0.12) / TUNE.revealT)), hr = k * R * 0.8; // (a beat, then it opens, quickly)
    if (hr > 0) { c.globalCompositeOperation = "destination-out"; path(W / 2, H / 2, hr, 0); c.fill(); c.globalCompositeOperation = "source-over"; }
    if (t < 0.2 + TUNE.revealT) requestAnimationFrame(tick); else cv.remove();
  };
  requestAnimationFrame(tick);
}
// each piece is a quad with its own picture; rise: how far up out of its own foot it has come (0 to 1)
const l2Scene = new THREE.Scene(), l2Tex = {};
const L2_FS = `uniform sampler2D map; uniform float rise, alpha, cut; varying vec2 vUv;
  void main() { vec2 uv = vec2(vUv.x, vUv.y + (1.0 - rise)); if (uv.y > 1.0 || vUv.y < cut) discard; /* (cut: below the ground the whole ruins rise from) */ /* (its top first, coming up out of its foot) */ vec4 c = texture2D(map, uv); if (c.a < 0.02) discard; gl_FragColor = vec4(c.rgb, c.a * alpha); }`;
function l2Quad(src) {
  const tex = l2Tex[src] || (l2Tex[src] = new THREE.TextureLoader().load(src));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, rise: { value: 1 }, alpha: { value: 1 }, cut: { value: -1 } }, vertexShader: BACK_VS, fragmentShader: L2_FS, transparent: true, depthTest: false, depthWrite: false }));
  m.visible = false; l2Scene.add(m); return m;
}
let l2Q = null;
// a piece at x, y (its top left, postcard pixels) w x h, in the card; scaled about its foot (k)
function l2Place(m, x, y, w, h, rise = 1, alpha = 1, k = 1, d = L2_NO, cut = -1) {
  const s = FR.h / 1500 * (micro.lvZ || 1), [cx, foot] = cardXY((x + w / 2 - 50) / 2000 + d[0], (y + h) / 1500 + d[1]);
  m.position.set(cx, -(foot - h * s * k / 2), 0); m.scale.set(w * s * k, h * s * k, 1);
  m.material.uniforms.rise.value = rise; m.material.uniforms.alpha.value = alpha; m.material.uniforms.cut.value = cut; m.visible = rise > 0 && alpha > 0 && cut < 1;
}
const L2_NO = [0, 0];
// the same, turned by ang (radians, clockwise on the screen) about a point (pvx, pvy, postcard pixels), and scaled about
// its middle by k
function l2PlaceRot(m, x, y, w, h, alpha, d, ang, pvx, pvy, k = 1) {
  const s = FR.h / 1500 * (micro.lvZ || 1), [cx, cy] = cardXY((x + w / 2 - 50) / 2000 + d[0], (y + h / 2) / 1500 + d[1]), [px, py] = cardXY((pvx - 50) / 2000 + d[0], pvy / 1500 + d[1]);
  const c = Math.cos(ang), sn = Math.sin(ang), vx = cx - px, vy = cy - py;
  m.position.set(px + vx * c - vy * sn, -(py + vx * sn + vy * c), 0); m.scale.set(w * s * k, h * s * k, 1); m.rotation.z = -ang;
  m.material.uniforms.rise.value = 1; m.material.uniforms.alpha.value = alpha; m.material.uniforms.cut.value = -1; m.visible = alpha > 0;
}
// a tap on one of the domes' balloons (from the level's own tap, environment-sequence.js): it pops. In the air its dome
// drops the rest of the way; the last one's (the jhumka's) starts the end at once: the zoom into it, its pop, the start
function tapBalloon(cx, cy) {
  const s = micro.l2; if (!micro.envLevel || levelNow().script !== "l2" || !s || s.domes < 0 || s.ended || s.zoomT != null || !s.bAt) return false; // (not once the end's zoom has begun)
  s.popped = s.popped || []; s.cur = s.cur || []; s.drop = s.drop || []; const X = cx + panNow();
  for (let i = L2.domes.length - 1; i >= 0; i--) {
    const b = s.bAt[i]; if (!b || (s.popped && s.popped[i] != null)) continue;
    if (Math.hypot(X - b[0], cy - b[1]) > b[2] * 0.65 + 10) continue;
    if (i === L2.domes.length - 1) { s.zoomT = 0; buzz(10); return true; } // (the jhumka's: the end, as ever: the zoom into it, its pop, the start)
    s.popped[i] = s.domes; pop(); buzz([10, 20]);
    const t = (s.domes - i * L2_STAGGER) / L2_FALL, c = s.cur[i];
    if (t < 1 && c) s.drop[i] = { t0: s.domes, dy: c.dy, dx: c.dx, th: c.th };
    return true;
  }
  return false;
}
// how far one of level 2's things has been moved from where it is in the postcard (in the editor)
const l2Delta = id => { const b = l2Item(id), a = L2_AT[id]; return b ? [b.x - a[0], b.y - a[1]] : L2_NO; };
function drawLevel2() {
  const s = micro.l2; if (!s) return;
  const dR = l2Delta("ruins"), dS = l2Delta("sit");
  if (!l2Q) l2Q = { bld: L2.bld.map(p => l2Quad(p[0])), domes: L2.domes.map(p => l2Quad(p[0])), balloons: L2.domes.map(() => l2Quad(L2.balloon[0])), sit: L2.sit.map(p => l2Quad(p[0])) };
  for (const m of l2Scene.children) m.visible = false;
  // the ruins: the whole structure rising out of the ground at its foot (L2_EVERY 0), or each piece out of its own foot,
  // one after another
  if (s.bld >= 0 && L2_EVERY > 0) L2.bld.forEach(([, x, y, w, h], i) => l2Place(l2Q.bld[i], x, y, w, h, smooth((s.bld - i * L2_EVERY) / L2_RISE), 1, 1, dR));
  else if (s.bld >= 0) { // the whole ruins at once, rising out of the ground at their foot
    const foot = Math.max(...L2.bld.map(p => p[2] + p[4])), top = Math.min(...L2.bld.map(p => p[2])), lift = (foot - top) * (1 - smooth(s.bld / L2_RISE));
    L2.bld.forEach(([, x, y, w, h], i) => l2Place(l2Q.bld[i], x, y + lift, w, h, 1, 1, 1, dR, (y + lift + h - foot) / h));
  }
  // the sitting person: pops up on the jali; their balloons float up out of their hand
  if (s.sit >= 0) {
    const k = s.sit < 0.5 ? 0.6 + 0.5 * Math.sin(Math.min(1, s.sit / 0.5) * Math.PI * 0.75) : 1, a = Math.min(1, s.sit / 0.25);
    L2.sit.forEach(([, x, y, w, h], i) => {
      if (i < 2) { const b = ease(Math.min(1, Math.max(0, (s.sit - 0.4 - i * 0.3) / 1.4))), bob = Math.sin(simT * 0.9 + i * 2) * 6; l2Place(l2Q.sit[i], x, y + (1 - b) * 260 + bob, w, h, 1, b, 1, dS); }
      else l2Place(l2Q.sit[i], x, y, w, h, 1, a, k, dS);
    });
  }
  // the domes on their balloons: each drifts down from well above the card onto its place, hanging from its balloon's
  // string and swinging under it, wandering a little side to side (less as it nears), touching down softly and settling.
  // A balloon tapped (tapBalloon) pops: its dome, if still in the air, drops the rest of the way, thuds and bounces
  s.bAt = s.bAt || []; s.cur = s.cur || []; s.drop = s.drop || [];
  if (s.domes >= 0) L2.domes.forEach(([, x, y, w, h, tx], i) => {
    const td = s.domes - i * L2_STAGGER, t = td / L2_FALL; if (t <= 0) return;
    const ph = i * 2.1, D = s.drop[i];
    let dx, dy, th;
    if (!D) {
      const q = Math.min(1, t), p = 0.3 * q * q * (3 - 2 * q) + 0.7 * (1 - (1 - q) * (1 - q)), up = 1 - p, lt = Math.max(0, td - L2_FALL);
      dx = 34 * Math.pow(up, 0.8) * (0.7 * Math.sin(simT * 0.55 + ph) + 0.3 * Math.sin(simT * 1.37 + ph * 0.4));
      dy = -(y + h + TUNE.dropH) * up + 6 * Math.sin(simT * 1.6 + ph) * up + (t >= 1 ? 3 * Math.exp(-lt * 6) * Math.sin(lt * 16) : 0);
      th = (0.1 * Math.sin(simT * 1.9 + ph) + 0.05 * Math.sin(simT * 0.8 + ph * 1.7)) * Math.pow(up, 0.6) + (t >= 1 ? 0.05 * Math.exp(-lt * 3) * Math.sin(lt * 9) : 0);
      s.cur[i] = { dx, dy, th };
    } else { // popped in the air: it falls the rest of the way, straightening, and bounces
      const ft = s.domes - D.t0, G = 2600, tl = Math.sqrt(Math.max(0, -2 * D.dy / G)), f = tl > 0 ? Math.min(1, ft / tl) : 1;
      dx = D.dx * (1 - f); th = D.th * (1 - f);
      if (ft < tl) dy = D.dy + 0.5 * G * ft * ft;
      else { const lt = ft - tl; dy = -12 * Math.exp(-lt * 7) * Math.abs(Math.sin(lt * 12)); th += 0.04 * Math.exp(-lt * 5) * Math.sin(lt * 14); if (!D.thud) { D.thud = true; rumble(); buzz([30, 20, 30]); } }
    }
    const pvx = x + tx + dx, pvy = y + dy; // (where its string is tied: what it hangs from, and swings about)
    l2PlaceRot(l2Q.domes[i], x + dx, y + dy, w, h, 1, dR, th, pvx, pvy);
    const [, bw, bh] = L2.balloon, bob = t >= 1 ? Math.sin(simT * 0.9 + i) * 4 : 0; // (landed: the balloon still tugs a little)
    const p0 = s.popped && s.popped[i], pt = p0 != null ? (s.domes - p0) / 0.14 : 0; // popped: a quick swell, and gone
    const ba = -th * 0.6 + 0.04 * Math.sin(simT * 1.2 + ph); // (the balloon leaning the other way, a little behind)
    if (pt < 1) {
      l2PlaceRot(l2Q.balloons[i], pvx, pvy - bh + bob, bw, bh, 1 - pt, dR, ba, pvx, pvy + bob, 1 + 0.25 * pt);
      const m = l2Q.balloons[i], sc = m.scale.x / bw / (1 + 0.25 * pt), ox = (BALLOON_BODY[0] - bw / 2) * sc, oy = (BALLOON_BODY[1] - bh / 2) * sc, c = Math.cos(ba), sn = Math.sin(ba);
      s.bAt[i] = [m.position.x + ox * c - oy * sn, -m.position.y + ox * sn + oy * c, BALLOON_BODY[2] * sc]; // (its body, on the screen: for a tap, and the end's zoom)
      if (i === L2.domes.length - 1) s.bodyAt = s.bAt[i];
    } else s.bAt[i] = null;
  });
  renderer.render(l2Scene, frontCam);
}
