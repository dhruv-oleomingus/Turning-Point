// ====================================================================================================================
// JALI SEQUENCE: after the grey, your jali, frame by frame (JaliPrevisDesktop 1-4). Presses 1-4 lay frame 1's four
// strips, left to right, each up to a torn edge at its seam, until the card is all jali (and the cells are gone).
// The frames are one long picture: from press 5 the camera moves on along it, and every press makes it go faster, until
// it reaches the arch at the picture's end and stops there with a jolt, and the first person shoots out (transitions.js, 4). The knuckle-crack plays on every press.
//
// Comes from: transitions.js, 2 ("cells -> jali": jaliReady() says when the presses belong here).
// Hands over to: transitions.js, 4 ("jali -> environment": presses 9 and 10, once jaliPress() says the jali is done).
// ====================================================================================================================
// the pictures the growing culture turns into, one after another: the map of Delhi, then two carved stone jalis
const JALI1_TEX = new THREE.TextureLoader().load("data/jali1.jpg"), JALI2_TEX = new THREE.TextureLoader().load("data/jali2.jpg");

const TN = k => (+TUNE[k]).toFixed(4); // a setting, written into the shader
const JALI_PRESSES = 7; // (kept for the transition's numbering: the jali's presses now run until the camera reaches the arch)
// after frame 1: each press adds to the camera's speed along the picture (it never stops between presses), until it
// reaches the arch and stops there with a jolt, and the first person shoots out (transitions.js)
const JALI_GO = { start: 0.16, add: 0.24, max: 1.8, ease: 3 }; // card widths a second: the first press's speed, each press's more, the most; how quickly it takes the new speed
// presses 5-7: the columns of panels, from PANEL_X0 (in card widths, just inside the card's torn right edge), each
// PANEL_W card heights wide (so they keep their shape on a wide card or a tall phone)
const PANEL_X0 = TUNE.panelX0, PANEL_W = TUNE.panelW; // (TUNE: the sequence editor)
const panelW = () => PANEL_W / (FR.w / FR.h);                      // a column's width, in card widths
// your jali, frame by frame (JaliPrevisDesktop 1-4), lined up into one long picture (jali-pano.jpg: each frame carries on
// from the last, to the arch). In card heights (1800px of the frames): where frame 1's strips meet, how long the
// picture is, and where frames 2, 3 and 4 start along it
const JF = { cuts: [0.4, 0.7, 0.983], pw: 4351 / 1800, at: [1300 / 1800, 1938 / 1800, 2779 / 1800] };
// on a phone (whose card shows frame 1 from 0.33 to 1.0 only): the three presses' tears spread evenly over what it shows,
// and each press's strip is cut unevenly into `rows` pieces (torn edges, no pale lip), laid one after another, left to
// right, `every` seconds apart
const JF_PHONE = { cuts: [0.55, 0.77, 0.983], rows: 3, every: 0.14 }, JF_WIDE = { rows: 1, every: 0 };
const JF_C0 = () => 2 / 3 - 0.5 * FR.w / FR.h;                                     // (a frame is centred on a narrower card)
const jaliPanelsEnd = () => (JF.pw - JF_C0()) / (FR.w / FR.h);                     // where the picture ends: the arch goes here
// the camera: the tissue point at the middle of the card is (cx + pan, cy); pan grows as the camera moves on right
const panPx = (p = micro.jPan || 0, z = micro.zk || 1) => p * FR.w / z;
// where the camera should be, in card widths: still for presses 1-4, then on right to keep each new piece's frontier in
// sight (presses 5-7), then wherever the transition wants it (envPanTarget() in transitions.js)
const panTarget = () => { const st = micro.jStage || 0; return st <= 4 ? 0 : st < ENV_PRESSES ? envPanTarget(ENV_PRESSES) : envPanTarget(st); }; // (moving on: the arch is where it stops)
// once the four jali pieces cover the card, the cells are gone for good: nothing is worked out for them after that, and
// wherever the jali (and what follows) does not cover, the background is black
const cellsGone = () => micro.jaliT >= 0 && (micro.jStage || 0) >= 4;
// how much further back the view sits once the jali opens (used by zoomTarget() in cell-sequence.js)
const jaliZoom = () => (micro.jaliT >= 0 ? TUNE.jaliZoom : 1); // and back a little more as the jali opens

// back to the start (called from seedTiling() in cell-sequence.js)
function resetJali() { micro.jPressAt = null; micro.autoArch = null; micro.p2At = null; micro.archSwing = null; micro.jPanV = 0; micro.jVel = 0; micro.jVelT = 0; micro.forceGray = false; micro.jaliT = -1; micro.jStage = 0; micro.jPan = 0; micro.cutups = []; microMat.uniforms.pcN.value = 0; }

// every frame while the tissue is up (called from updateMicro() in cell-sequence.js)
function updateJali(dt, u) {
  if (micro.jaliT >= 0) { micro.jaliT += dt; u.jaliT.value = 1; u.jStage.value = micro.jStage;
      // the whole camera glides to where it should be
      if (micro.jStage > 4 && micro.jStage < ENV_PRESSES) {
        // moving on along the picture, as fast as the presses have made it; at the arch it stops, the arch's own stage begins
        micro.jVel = (micro.jVel || 0) + ((micro.jVelT || 0) - (micro.jVel || 0)) * (1 - Math.exp(-dt * JALI_GO.ease));
        const tg = envPanTarget(ENV_PRESSES); micro.jPan = (micro.jPan || 0) + micro.jVel * dt;
        if (micro.jPan >= tg) { micro.jPan = tg; micro.jPanV = micro.jVel; micro.jStage = ENV_PRESSES; micro.envArchT = 0; micro.archSwing = null; buzz([20, 30, 40]); }
      } else if (micro.jStage >= ENV_PRESSES && micro.archSwing !== false) {
        // on to the arch with some force: it speeds up, swings a little past and settles back (then glides as before)
        const tg = panTarget(), x = micro.jPan || 0; micro.jPanV = (micro.jPanV || 0) + ((tg - x) * 60 - (micro.jPanV || 0) * 11) * dt; // (it arrives at speed: a jolt past, and back)
        micro.jPan = x + micro.jPanV * dt; if (Math.abs(tg - micro.jPan) < 0.002 && Math.abs(micro.jPanV) < 0.01) micro.archSwing = false;
      } else micro.jPan = (micro.jPan || 0) + (panTarget() - (micro.jPan || 0)) * (1 - Math.exp(-dt * TUNE.panSpeed));
      u.jPan.value = micro.jPan;
      { const ph = phoneFrame(), P = ph ? JF_PHONE : JF_WIDE; u.jCuts.value.set(...(ph ? JF_PHONE.cuts : JF.cuts)); u.jRows.value = P.rows; u.jEvery.value = P.every; u.jPressT.value = micro.jaliT - (micro.jPressAt ?? -99); }
      u.jN.value = Math.min(JALI_PRESSES - 4, Math.max(0, micro.jStage - 4));          // how many of the moving-on pieces are down
      u.jaliSweep.value = micro.jStage >= 4 ? ease(Math.min(1, (micro.jaliT - micro.sweepAt) / 1.6)) : 0; u.jaliS.value = 1.15 - 0.15 * smooth((micro.jaliT - 0.6) / 3.2);
      u.jaliR.value = 0.42 * Math.min(FR.w, FR.h) / micro.zk; u.jaliI.value = micro.jaliI;
      u.crackC.value.forEach((v, i) => { const c = (micro.crackCells || [])[i]; if (c) v.set(c.x, c.y); else v.set(-1e5, -1e5); }); }
  else u.jaliT.value = 0;
}

// a press, once the grey has come (called from microPointer() in cell-sequence.js)
function jaliPress(ev) {
  if ((micro.jStage || 0) >= ENV_PRESSES) return false;   // at the arch: the press is the transition's (transitions.js, 4)
  if (phoneFrame() && micro.jStage === 3) micro.jStage = 4; // (a phone: the 4th press already moves the camera on; its narrower card shows frame 1 whole after three)
  if ((micro.jStage || 0) >= 4) { // moving on: each press adds to the camera's speed
    micro.jVelT = micro.jStage === 4 ? JALI_GO.start : Math.min(JALI_GO.max, (micro.jVelT || 0) + JALI_GO.add); micro.jStage = 5;
    if (!playSound(CRACK, 0.6)) pop(); buzz([12, 40, 20]); return true;
  }
  // four presses: four big torn pieces of jali, left to right, until the card is all jali (and the cells are gone); then
  // presses 5-7 move on right and lay one more column each (one, two, three); after the third the camera goes on to the
  // arch by itself
  micro.jStage = (micro.jStage || 0) + 1; if (micro.jaliT < 0) micro.jaliT = 0; micro.jPressAt = micro.jaliT; // (its pieces come in from now)
  if (!playSound(CRACK, 0.6)) pop(); // the stone cracking open
  buzz([12, 40, 20]);
  return true;
}

// ---------- its part of the screen shader (put together in shader.js) ----------
const JALI_UNIFORMS = {
  jali2: { value: JALI2_TEX },
  jaliOld: { value: JALI1_TEX },
  pcN: { value: 0 },
  jPan: { value: 0 },
  jN: { value: 0 },
  pcR: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
  pcA: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
  pcS: { value: new Array(16).fill(0.5) },
  jaliT: { value: 0 },
  jaliS: { value: 0.7 },
  jaliR: { value: 100 },
  jaliI: { value: 0 },
  jaliSweep: { value: 0 },
  jStage: { value: 0 },
  jaliP: { value: new THREE.Vector2() },
  crackP: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
  crackC: { value: Array.from({ length: 5 }, () => new THREE.Vector2(-1e5, -1e5)) },
  jaliPs: { value: new THREE.Vector2() },
  jaliF1: { value: new THREE.TextureLoader().load(lite("data/jali-pano.jpg")) },
  jCuts: { value: new THREE.Vector3(...JF.cuts) }, jRows: { value: 1 }, jEvery: { value: 0 }, jPressT: { value: 99 },
};
const GLSL_JALI = `      if (jaliT > 0.0) {
        // after the grey: your jali, one long picture. Presses 1-4 lay frame 1's four strips, left to right (each up to a
        // torn edge at its seam); then the camera moves on along it, press by press (frames 2, 3, 4), to the arch at its end
        float H = win.w, px = 1.0 / H, Ac = win.z / win.w;
        vec2 q = (sp - win.xy) / win.zw;                                        // 0..1 across the card, y down
        vec2 h = (sp - win.xy) / H;                                             // in card heights
        float inCard = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        float X = (q.x + jPan) * Ac + (2.0 / 3.0 - 0.5 * Ac);                 // along the picture, in card heights (centred on a narrower card)
        float cutNow = jStage > 3.5 ? 99.0 : jStage > 2.5 ? jCuts.z : jStage > 1.5 ? jCuts.y : jCuts.x;
        float cutWas = jStage > 3.5 ? jCuts.z : jStage > 2.5 ? jCuts.y : jStage > 1.5 ? jCuts.x : 0.0;
        // this press's strip fills in as torn patches, organic, one after another down it (a phone: five; wide: none, the
        // strip at once), and then its own torn edge closes the last gaps. (From the card's left edge at least: on a phone
        // the picture's start is off the card)
        cutWas = max(cutWas, 2.0 / 3.0 - 0.5 * Ac);
        float tear = (vnoise(h * 5.0 + jStage * 3.1) - 0.5) * 0.03 + (vnoise(h * 34.0 + 2.7) - 0.5) * 0.008 + (vnoise(h * 150.0) - 0.5) * 0.003;
        float cut = cutNow, inP = 0.0;
        if (jRows > 1.5 && jPressT < jRows * jEvery + 0.2) {
          // a phone: the strip is cut unevenly into a few pieces (each cut a torn line running down it, wavering and leaning),
          // laid one after another, left to right, each on the ones before
          cut = cutWas;
          vec2 P = vec2(X, q.y); float w = max(cutNow - cutWas, 1e-3);
          float O = (X - cutWas) / w + (vnoise(P * 2.2 + jStage * 5.3) - 0.5) * 0.4 + (vnoise(P * 38.0 + jStage) - 0.5) * 0.05 + (vnoise(P * 140.0) - 0.5) * 0.012;
          float pieces = min(jRows, floor(jPressT / max(jEvery, 1e-3)) + 1.0);   // how many of its pieces are down
          // where each cut falls along the strip: uneven (with three: the first a quarter to two fifths of it, the next to between three fifths and four fifths)
          float th = pieces >= jRows ? 99.0 : (pieces + (hash(vec2(jStage, pieces)) - 0.5) * 0.6) / jRows;
          inP = 1.0 - smoothstep(th - px * 0.6, th + px * 0.6, O);
          inP *= 1.0 - smoothstep(cutNow - px, cutNow + px, X + tear); // (not past where the strip will end: its own torn edge)
        }
        float sd = X - cut + tear;
        float inJ = max(1.0 - smoothstep(-px, px, sd), inP) * step(0.0, X) * step(X, ${JF.pw.toFixed(4)}) * inCard;
        vec3 jc = texture2D(jaliF1, vec2(X / ${JF.pw.toFixed(4)}, 1.0 - q.y)).rgb;
        c = mix(c, jc, inJ);
      }`;
