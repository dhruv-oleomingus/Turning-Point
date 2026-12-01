/* =====================================================================
   explorations/confluence/peel.js — the surface you peel.
   A reaction–diffusion pattern grows on a sheet (js/rd.js, tuned towards
   tendrils). Once grown, the tendrils are cut into pieces a hand can take —
   or, with PIECE = 0, left whole, as long as they grow — and each piece is
   cut from the sheet's art (art/art.json: "pieces", or the "surface" itself):
   drag one and it peels up after the
   pointer — curling over a little cylinder at the fold, its underside
   chrome — and, let go far enough, comes away and falls out of the frame, leaving a hole through which
   the picture behind (art.js) shows. Not far enough, it settles back.

   The peel is drawn in one pass of a fragment shader: for each pixel, which
   part of the lifted shape lands there (flat and flipped, on the back of the
   curl, on its front), else the sheet itself (paper, foil, or a hole).

   With opts.pattern (an SVG: art/art.json "pattern") the shapes are not grown
   but drawn from that file: every filled shape in it is a piece, exactly as
   long as it is drawn there, the same each visit (turned a quarter on an
   upright frame).

   TPPeel.create(canvas, { surface, pieces, pattern, onReady, onPeel }) → { layout(w, h), regrow(), down / move / up(x, y), ok }
   ===================================================================== */
window.TPPeel = (function () {
  "use strict";
  const LONG_SVG = 720;      // grid cells across the long side for a drawn pattern (finer: crisper edges)
  const LONG = 300;          // simulation cells across the frame's long side (more = a denser, finer pattern; 300 ≈ the laser-cut pattern)
  const STEPS = 5200;        // how long the pattern grows
  const GROW_PER_FRAME = 80; // so you see it grow
  const DOT_BIAS = -.25, ANISO = .3;   // towards tendrils (−1 lines … +1 dots), and how strongly they run one way (low: they meander)
  const THRESH = .075;       // where a shape's edge is drawn (lower = fatter tendrils, thinner paper between them)
  const STICK = .15;         // a sticky peel: the fold follows the pointer at most this far per second (share of the frame's width) …
  const SLIP = 0;            // … catching and slipping as it goes (0: smooth, 1: stops dead now and then)
  const SETTLE = 1900;       // ms a piece let go too soon takes to lie back down
  const PIECE = 0;           // tendrils longer than this (cells) are cut into pieces of about this size; 0: left whole, however long
  const FALL = 9.1;          // how fast a peeled piece falls (frame heights per second²)
  const MIN_DOWN = .45;      // a strand peels downwards from its top: the pull must point at least this much down
  const GRAB = .035;         // how near its top (share of the frame's height) a strand can be taken
  const NUDGE = 44, NUDGE_MS = 1300;   // a tap anywhere else on it: its top folds down this far (px) and back, to show where to peel
  const KEEP = .6;           // let go with more than this share of a shape lifted, and it comes away —
  const KEEP_CELLS = 280;    // or this many cells of it (a long tendril needn't be pulled a third of its length)
  const B_SCALE = 2;         // the pattern's B (≈ 0 … .5) × this, stored 0 … 1

  const VS = `#version 300 es
  in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uB;        // the pattern (B), linear
  uniform sampler2D uLab;      // which shape each cell belongs to (r + g·256), nearest
  uniform sampler2D uGone;     // shapes peeled away (by id: x = id % 256, y = id / 256)
  uniform sampler2D uGround;   // the sheet's art (art.json "surface"), over the whole frame
  uniform sampler2D uPieces;   // what the cut shapes show ("pieces", or the surface again)
  uniform vec4 uGM; uniform vec4 uPM;   // where each image lies: left, top, width, height (frame css px, covering it)
  uniform vec2 uRes; uniform float uDpr; uniform vec2 uSize;   // canvas px; css px per device px; frame css px
  uniform vec3 uView;   // the part of the sheet in view: its top-left (frame px) and how close (1: all of it)
  uniform vec2 uGrid; uniform float uCell; uniform float uThr;
  uniform int uPid; uniform vec2 uF; uniform vec2 uU; uniform float uR; uniform vec2 uFly; uniform float uFA; uniform float uSpin; uniform vec2 uPiv; uniform float uDet;   // uDet 1: it has come away, the part still flat comes with it
  uniform int uHover; uniform vec2 uPtr; uniform float uGrown;
  out vec4 o;
  const float PI = 3.14159265;

  float bAt(vec2 p){ if (p.x < 0.0 || p.y < 0.0 || p.x > uSize.x || p.y > uSize.y) return 0.0; return texture(uB, p / (uCell * uGrid)).r; }
  int labAt(vec2 p){
    if (p.x < 0.0 || p.y < 0.0 || p.x >= uSize.x || p.y >= uSize.y) return 0;
    ivec2 c = clamp(ivec2(floor(p / uCell)), ivec2(0), ivec2(uGrid) - 1);
    vec2 v = texelFetch(uLab, c, 0).rg * 255.0;
    return int(v.r + .5) + int(v.g + .5) * 256;
  }
  bool gone(int id){ return id > 0 && texelFetch(uGone, ivec2(id % 256, id / 256), 0).r > .5; }
  float ins(float b){ return smoothstep(uThr - .045, uThr + .045, b); }
  // is the sheet open here (a shape peeled away, or lifted by the peel in hand)?
  float holeAt(vec2 p){
    int id = labAt(p); if (id <= 0) return 0.0;
    bool lifted = gone(id) || (id == uPid && (uDet > .5 || dot(p - uF, uU) < 0.0));
    return lifted ? ins(bAt(p)) : 0.0;
  }
  // a point of the shape in hand
  float mem(vec2 p){ return (labAt(p) == uPid) ? ins(bAt(p)) : 0.0; }
  float rimAt(vec2 p){ return 1.0 - smoothstep(uThr, uThr + .16, bAt(p)); }   // near its edge: the foil's cut edge shows

  vec2 gUV(vec2 p){ return (p - uGM.xy) / uGM.zw; }
  vec2 pUV(vec2 p){ return (p - uPM.xy) / uPM.zw; }
  vec3 foil(vec2 p){
    vec3 tex = texture(uPieces, pUV(p)).rgb;
    float e = 1.6;
    float gx = bAt(p + vec2(e, 0)) - bAt(p - vec2(e, 0)), gy = bAt(p + vec2(0, e)) - bAt(p - vec2(0, e));
    float lit = clamp(.5 - (gx * .9 + gy * 1.1) * 1.4, 0.0, 1.0);   // a bevel, lit from the top left
    return tex * (.86 + .32 * lit);
  }
  vec3 chrome(vec2 q, float tilt, float crinkle){
    float s = dot(q / uSize, vec2(.78, .62)) * 1.9 + uPtr.x * .9 - uPtr.y * .5 + tilt * .55 + crinkle * .35;
    float band = .5 + .5 * sin(s * 6.2832);
    float spec = pow(max(0.0, sin(s * 3.1416 + 1.1)), 30.0) + pow(max(0.0, cos(tilt * 2.4 - .6)), 18.0) * step(.01, tilt) * .7;
    vec3 c = mix(vec3(.24, .26, .31), vec3(.9, .93, .97), band) + spec * .85;
    c *= 1.0 + .07 * vec3(sin(s * 11.0), sin(s * 11.0 + 2.1), sin(s * 11.0 + 4.2));   // a faint oil-film colour
    return c;
  }
  // the shape in hand, at screen point q: alpha (front-to-back: flipped flat part, back of the curl, front of the curl)
  float flapAt(vec2 q, out vec3 col){
    col = vec3(0.0);
    if (uPid < 0) return 0.0;
    q -= uFly;
    if (uSpin != 0.0) { vec2 d = q - uPiv; float c = cos(uSpin), s = sin(uSpin); q = uPiv + vec2(c * d.x + s * d.y, -s * d.x + c * d.y); }   // turning as it falls
    float t = dot(q - uF, uU), m;
    vec2 p;
    if (t >= 0.0) {                                   // flipped over, lying flat beyond the fold: its chrome underside up
      float a = t + PI * uR; p = q - (t + a) * uU; m = mem(p);
      if (m > 0.0) { float cr = dot(texture(uPieces, pUV(p) * 1.7).rgb, vec3(.33)); col = chrome(q, 0.0, cr) * (1.0 - .35 * rimAt(p)); return m * uFA; }
    }
    if (uR > .01 && t < 0.0 && t > -uR) {
      float s = clamp(-t / uR, 0.0, 1.0);
      float th = PI - asin(s); float a = uR * th; p = q - (t + a) * uU; m = mem(p);   // over the top of the curl: underside
      if (m > 0.0) { col = chrome(q, th, 0.0) * (.75 + .25 * s) * (1.0 - .3 * rimAt(p)); return m * uFA; }
      th = asin(s); a = uR * th; p = q - (t + a) * uU; m = mem(p);                      // rising into the curl: the foil's face, turning from the light
      if (m > 0.0) { col = foil(p) * (.55 + .45 * cos(th)); return m * uFA; }
    }
    if (uDet > .5 && t >= 0.0) { p = q; m = mem(p); if (m > 0.0) { col = foil(p); return m * uFA; } }   // the rest of it, never lifted, falling with it
    return 0.0;
  }
  float flapHere(vec2 q){ vec3 c; return flapAt(q, c); }

  void main(){
    vec2 q = uView.xy + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr / uView.z;
    // the sheet
    float b = bAt(q), inS = ins(b) * uGrown;
    int id = labAt(q);
    float hole = holeAt(q) * uGrown;
    vec3 paper = texture(uGround, gUV(q)).rgb;
    // the foil stands a little proud of the paper: its shadow (more for the one under the pointer)
    vec2 so = vec2(1.2, 2.0);
    int sid = labAt(q - so * 2.2);
    float lifted = (sid == uHover && sid > 0) ? 2.2 : 1.0;
    float sh = ins(bAt(q - so * lifted)) * (1.0 - holeAt(q - so * lifted)) * uGrown;
    paper *= 1.0 - .16 * sh * (1.0 - inS);
    vec3 sheet = mix(paper, foil(q) * (id == uHover && id > 0 ? 1.07 : 1.0), inS);
    // the cut: a fine dark line round each shape (it is all that shows of a shape cut from the surface itself)
    float cut = (1.0 - smoothstep(0.0, .07, abs(b - uThr))) * uGrown;
    sheet *= 1.0 - .38 * cut;
    vec4 base = vec4(sheet, 1.0);
    if (hole > 0.0) {
      // through the hole: the picture (behind this canvas), shaded by the edge of the sheet above it
      vec2 L = vec2(5.0, 8.0);
      float occ = 0.0;
      for (int k = 1; k <= 3; k++) occ += 1.0 - holeAt(q - L * float(k) / 3.0);
      occ /= 3.0;
      vec4 through = vec4(0.0, 0.0, 0.0, .5 * occ);
      base = mix(base, through, hole);
    }
    // the shadow of the shape in hand on what is below it
    if (uPid >= 0) {
      float lift = clamp(uR / 14.0, .35, 1.6);
      float fs = flapHere(q - vec2(4.0, 7.0) * lift) * .32;
      base.rgb *= 1.0 - fs; base.a += fs * 1.4 * (1.0 - base.a);
    }
    vec3 fc; float fa = flapAt(q, fc);
    o = vec4(fc * fa, fa) + base * (1.0 - fa);
  }`;

  function compile(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; }

  function create(canvas, opts = {}) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    const api = { ok: false };
    if (!gl) return api;
    const vs = compile(gl, gl.VERTEX_SHADER, VS), fs = compile(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return api;
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, "aPos"); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return api; }
    const U = {}; ["uB", "uLab", "uGone", "uGround", "uPieces", "uGM", "uPM", "uRes", "uDpr", "uSize", "uView", "uGrid", "uCell", "uThr", "uPid", "uF", "uU", "uR", "uFly", "uFA", "uSpin", "uPiv", "uDet", "uHover", "uPtr", "uGrown"].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (filter, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; };
    const tB = tex(gl.LINEAR, gl.CLAMP_TO_EDGE), tLab = tex(gl.NEAREST, gl.CLAMP_TO_EDGE), tGone = tex(gl.NEAREST, gl.CLAMP_TO_EDGE);
    // the sheet's two images (one, if the pieces are cut from the surface): flat colours until they load
    const image = (url, rgb) => {
      const im = { t: tex(gl.LINEAR, gl.MIRRORED_REPEAT), w: 0, h: 0 };
      gl.bindTexture(gl.TEXTURE_2D, im.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgb));
      if (url) { const el = new Image(); el.onload = () => { gl.bindTexture(gl.TEXTURE_2D, im.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); im.w = el.naturalWidth; im.h = el.naturalHeight; dirty = true; kick(); }; el.src = url; }
      return im;
    };
    const ground = image(opts.surface, [246, 243, 237, 255]), pieces = opts.pieces ? image(opts.pieces, [60, 90, 150, 255]) : ground;
    // an image laid to cover the frame, centred: [left, top, width, height]
    const cover = im => { if (!im.w) return [0, 0, fw || 1, fh || 1]; const k = Math.max(fw / im.w, fh / im.h); return [(fw - im.w * k) / 2, (fh - im.h * k) / 2, im.w * k, im.h * k]; };
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    // the simulation, on a canvas of its own
    const simCanvas = document.createElement("canvas"); simCanvas.width = simCanvas.height = 4;
    let rd = null;

    // state
    let W = 0, H = 0, fw = 0, fh = 0, cell = 1, dpr = 1;
    let Bv = null, lab = null, labD = null, cells = [], gone = new Uint8Array(65536), nLab = 0;
    let growing = false, grown = 0, frame = 0;
    let tops = [null];               // each strand's top (frame px)
    let peel = null;                 // { id, G, P, L, u, R, F, phase: "hand" | "back" | "fall" | "nudge", t0, from, to, fly, fa }
    let view = { x: 0, y: 0, z: 1 };   // closer in (scrolling): the page shows view.z times closer, from (view.x, view.y)
    let hover = 0, ptr = { x: 0, y: 0 }, dirty = true, raf = 0;
    const R0 = () => Math.max(9, Math.min(24, cell * 2.6));

    // a fixed pattern, drawn from the SVG
    let svg = null, svgReady = false, fade = 1;
    if (opts.pattern) { svg = new Image(); svg.onload = () => { svgReady = true; if (W) regrow(); }; svg.onerror = () => console.warn("Confluence: couldn't load " + opts.pattern); svg.src = opts.pattern; }
    function drawn() {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d");
      const iw = svg.naturalWidth || 2556, ih = svg.naturalHeight || 1632, turn = H > W;
      const sw = turn ? ih : iw, sh = turn ? iw : ih, k = Math.max(W / sw, H / sh);   // cover the frame, centred
      g.translate(W / 2, H / 2); if (turn) g.rotate(Math.PI / 2);
      g.drawImage(svg, -iw * k / 2, -ih * k / 2, iw * k, ih * k);
      const a = g.getImageData(0, 0, W, H).data;
      Bv = new Float32Array(W * H);
      const px = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) { const v = a[i * 4 + 3] / 255 * 2 * THRESH; Bv[i] = v; px[i] = Math.max(0, Math.min(255, Math.round(v * B_SCALE * 255))); }
      gl.bindTexture(gl.TEXTURE_2D, tB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, px);
    }
    function regrow() {
      if (!W) return;
      if (svg) {   // the drawn pattern: the sheet whole again, fading in
        gone = new Uint8Array(65536); cells = []; nLab = 0; peel = null; hover = 0;
        lab = new Int32Array(W * H); labD = new Int32Array(W * H);
        uploadGone();
        if (!svgReady) { Bv = null; uploadLabels(); return; }
        drawn(); label(); fade = 0; growing = false; dirty = true; kick(); opts.onReady && opts.onReady();
        return;
      }
      if (!rd) { rd = new TurningPattern(simCanvas, { seed: 1 + Math.floor(Math.random() * 900), dotBias: DOT_BIAS, anisotropy: ANISO, threshold: THRESH }); if (!rd.ok) return; }
      else rd.buildParams && Object.assign(rd.opts, { seed: 1 + Math.floor(Math.random() * 900) });
      if (!rd.start(W, H, 1)) return;
      const n = Math.round(W * H / 380);
      for (let i = 0; i < n; i++) rd.seed(Math.random() * W, Math.random() * H, 2.4, 1);
      gone = new Uint8Array(65536); cells = []; nLab = 0; peel = null; hover = 0;
      lab = new Int32Array(W * H); labD = new Int32Array(W * H);
      uploadLabels(); uploadGone();
      growing = true; grown = 0; frame = 0; dirty = true; kick();
    }
    function readB() {
      const st = rd.readState();
      if (!st) return;
      Bv = new Float32Array(W * H);
      const px = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) { const v = st[i * 4 + 1]; Bv[i] = v; px[i] = Math.max(0, Math.min(255, Math.round(v * B_SCALE * 255))); }
      gl.bindTexture(gl.TEXTURE_2D, tB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, px);
    }
    // each shape (4-connected) gets a number; the cells round its edge take it too, for the soft edge drawn there.
    // First the long tendrils (and the networks they join into) are cut into pieces of about PIECE cells: seeds spread
    // along each, grown out through it, and a one-cell slit where two pieces meet.
    function label() {
      const thr = THRESH;
      find4();
      let cut = false;
      for (let c = 1; c <= nLab; c++) {
        const list = cells[c]; if (!PIECE || list.length <= PIECE * 1.3) continue;
        const k = Math.ceil(list.length / PIECE), seeds = [list[(Math.random() * list.length) | 0]], md = new Float32Array(list.length).fill(1e9);
        while (seeds.length < k) {   // each next seed as far as can be from those already placed
          const sd = seeds[seeds.length - 1], sx = sd % W, sy = (sd / W) | 0; let bi = 0, bd = -1;
          for (let t = 0; t < list.length; t++) { const x = list[t] % W, y = (list[t] / W) | 0, d = (x - sx) ** 2 + (y - sy) ** 2; if (d < md[t]) md[t] = d; if (md[t] > bd) { bd = md[t]; bi = t; } }
          seeds.push(list[bi]);
        }
        const own = new Map(); let front = seeds.slice(); seeds.forEach((sd, i) => own.set(sd, i + 1));
        while (front.length) {
          const next = [];
          for (const q of front) { const x = q % W, y = (q / W) | 0, o = own.get(q);
            for (const j of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1]) if (j >= 0 && lab[j] === c && !own.has(j)) { own.set(j, o); next.push(j); } }
          front = next;
        }
        // the slit: this side of the seam opened right up, the other side lowered, so the gap runs on unbroken (diagonals too)
        const soften = [];
        for (const q of list) { const x = q % W, y = (q / W) | 0, o = own.get(q);
          for (const j of [x < W - 1 ? q + 1 : -1, y < H - 1 ? q + W : -1, x < W - 1 && y < H - 1 ? q + W + 1 : -1, x > 0 && y < H - 1 ? q + W - 1 : -1])
            if (j >= 0 && lab[j] === c && own.get(j) !== o) { Bv[q] = 0; soften.push(j); cut = true; } }
        for (const j of soften) Bv[j] *= .55;
      }
      if (cut) {
        const px = new Uint8Array(W * H);
        for (let i = 0; i < W * H; i++) px[i] = Math.max(0, Math.min(255, Math.round(Bv[i] * B_SCALE * 255)));
        gl.bindTexture(gl.TEXTURE_2D, tB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, px);
        find4();
      }
      labD.set(lab);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x; if (lab[k]) continue;
        for (let dy = -1; dy <= 1 && !labD[k]; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const l = lab[yy * W + xx]; if (l) { labD[k] = l; break; }
        }
      }
      // each strand's top: where it is taken from (its highest point; across its middle if it is flat there)
      tops = [null];
      for (let c = 1; c < cells.length; c++) {
        let ty = H, x0 = W, x1 = -1;
        for (const k of cells[c]) { const y = (k / W) | 0, x = k % W; if (y < ty) { ty = y; x0 = x1 = x; } else if (y === ty) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
        tops.push({ x: ((x0 + x1) / 2 + .5) * cell, y: ty * cell });
      }
      uploadLabels();
    }
    function find4() {
      const thr = THRESH;
      lab.fill(0); nLab = 0; cells = [null];
      for (let i = 0; i < W * H; i++) {
        if (Bv[i] <= thr || lab[i]) continue;
        const id = ++nLab, list = [], stack = [i]; lab[i] = id;
        while (stack.length) {
          const k = stack.pop(); list.push(k);
          const x = k % W, y = (k / W) | 0;
          if (x > 0 && !lab[k - 1] && Bv[k - 1] > thr) { lab[k - 1] = id; stack.push(k - 1); }
          if (x < W - 1 && !lab[k + 1] && Bv[k + 1] > thr) { lab[k + 1] = id; stack.push(k + 1); }
          if (y > 0 && !lab[k - W] && Bv[k - W] > thr) { lab[k - W] = id; stack.push(k - W); }
          if (y < H - 1 && !lab[k + W] && Bv[k + W] > thr) { lab[k + W] = id; stack.push(k + W); }
        }
        cells.push(list);
        if (nLab > 65000) break;
      }
    }
    function uploadLabels() {
      const px = new Uint8Array(W * H * 2);
      for (let i = 0; i < W * H; i++) { px[i * 2] = labD[i] & 255; px[i * 2 + 1] = labD[i] >> 8; }
      gl.bindTexture(gl.TEXTURE_2D, tLab); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, W, H, 0, gl.RG, gl.UNSIGNED_BYTE, px);
    }
    function uploadGone() { gl.bindTexture(gl.TEXTURE_2D, tGone); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, gone.map(v => v ? 255 : 0)); }

    function layout(w, h) {
      const nw = Math.round(w), nh = Math.round(h);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(nw * dpr); canvas.height = Math.round(nh * dpr);
      const changed = nw !== fw || nh !== fh, shape = (nw > nh) !== (fw > fh) || !W;
      fw = nw; fh = nh;
      if (shape) {   // a new grid for a new shape of frame (upright ⇄ wide): grown afresh
        const n = svg ? LONG_SVG : LONG;
        if (fw >= fh) { W = n; H = Math.round(n * fh / fw); } else { H = n; W = Math.round(n * fw / fh); }
        cell = fw / W; regrow();
      } else if (changed) cell = fw / W;
      dirty = true; kick();
    }

    // where a point (frame css px) falls: the shape under it, if any (and not gone)
    function shapeAt(x, y) {
      if (!Bv || growing) return 0;
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) return 0;
      const id = labD[cy * W + cx];
      return id && !gone[id] ? id : 0;
    }
    const lerp = (a, b, t) => a + (b - a) * t;
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    function setFold(pe) {
      const dx = pe.P.x - pe.G.x, dy = pe.P.y - pe.G.y;
      let L = Math.hypot(dx, dy);
      if (L > .5) {   // always downwards: a pull to the side or up only peels as far as it also goes down
        let ux = dx / L, uy = dy / L;
        if (uy < MIN_DOWN) { uy = MIN_DOWN; ux = (ux < 0 ? -1 : 1) * Math.sqrt(1 - uy * uy); }
        pe.u = { x: ux, y: uy }; L = Math.max(0, dx * ux + dy * uy);
      }
      pe.L = L; pe.R = pe.phase === "hand" || pe.phase === "nudge" ? Math.min(R0(), L * .3) : R0();
      const d = (L + Math.PI * pe.R) / 2;
      pe.F = { x: pe.G.x + pe.u.x * d, y: pe.G.y + pe.u.y * d };
    }
    function liftedShare(pe) {
      const list = cells[pe.id]; if (!list) return 0;
      let n = 0;
      for (const k of list) { const x = (k % W + .5) * cell, y = (((k / W) | 0) + .5) * cell; if ((x - pe.F.x) * pe.u.x + (y - pe.F.y) * pe.u.y < 0) n++; }
      return { share: n / list.length, n };
    }
    // where the flipped piece lies (its middle, and how far it reaches from there), and how it sets off falling
    function fallFrom(pe) {
      let sx = 0, sy = 0, n = 0;
      const pts = [];
      for (const k of cells[pe.id]) {
        const x = (k % W + .5) * cell, y = (((k / W) | 0) + .5) * cell, a = (pe.F.x - x) * pe.u.x + (pe.F.y - y) * pe.u.y;
        const d = a <= 0 ? 0 : a >= Math.PI * pe.R ? 2 * a - Math.PI * pe.R : a - pe.R * Math.sin(a / Math.max(pe.R, 1e-3));   // where it lies now
        const fx = x + pe.u.x * d, fy = y + pe.u.y * d; pts.push(fx, fy); sx += fx; sy += fy; n++;
      }
      pe.piv = { x: sx / n, y: sy / n }; pe.rad = 0;
      for (let i = 0; i < pts.length; i += 2) pe.rad = Math.max(pe.rad, Math.hypot(pts[i] - pe.piv.x, pts[i + 1] - pe.piv.y));
      pe.phase = "fall"; pe.drift = pe.u.x * fw * .18; pe.pop = fh * .14 + Math.max(0, -pe.u.y) * fh * .25;
      pe.turn = (pe.u.x >= 0 ? 1 : -1) * (.5 + Math.random() * .7);
    }

    const nearTop = (id, x, y) => { const t = tops[id]; return t && Math.hypot(x - t.x, y - t.y) <= Math.max(14, fh * GRAB); };
    // a strand is peeled from its top, downwards. Taken anywhere else, its top folds down a little and back, to show where
    function down(x, y) {
      const id = shapeAt(x, y); if (!id) return false;
      if (peel && peel.phase !== "nudge") return false;
      const t = tops[id];
      if (!nearTop(id, x, y)) {
        if (!peel) { peel = { id, G: { x: t.x, y: t.y }, P: { x: t.x, y: t.y }, T: { x: t.x, y: t.y }, last: 0, u: { x: 0, y: 1 }, L: 0, R: 0, F: { x: t.x, y: t.y }, phase: "nudge", t0: performance.now(), fly: { x: 0, y: 0 }, fa: 1, spin: 0, piv: { x: t.x, y: t.y } }; kick(); }
        return false;
      }
      peel = { id, G: { x: t.x, y: t.y }, P: { x: t.x, y: t.y }, T: { x: t.x, y: t.y }, last: 0, u: { x: 0, y: 1 }, L: 0, R: 0, F: { x: t.x, y: t.y }, phase: "hand", fly: { x: 0, y: 0 }, fa: 1, spin: 0, piv: { x, y } };
      setFold(peel); dirty = true; kick();
      return true;
    }
    function move(x, y) {
      ptr = { x, y };
      if (peel && peel.phase === "hand") peel.T = { x, y };   // the fold creeps after it (tick)
      else { const h = shapeAt(x, y); if (h !== hover) hover = h; canvas.style.cursor = !h ? "" : nearTop(h, x, y) ? "grab" : "pointer"; }
      dirty = true; kick();
    }
    function up() {
      if (!peel || peel.phase !== "hand") return;
      const lift = liftedShare(peel), now = performance.now();
      const span = Math.max(W, H) / LONG;   // KEEP_CELLS counts cells of the 300-across grid
      if (peel.L > 4 && (lift.share >= KEEP || lift.n / (span * span) >= KEEP_CELLS)) {
        // it comes away there and then — the curl still in it — and falls out of the frame
        fallFrom(peel); peel.t0 = now;
      }
      else { peel.phase = "back"; peel.t0 = now; peel.from = peel.L; peel.to = 0; }
      kick();
    }

    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    function tick(now) {
      raf = 0;
      let again = false;
      if (fade < 1) { fade = Math.min(1, fade + .04); dirty = true; again = true; }
      if (growing && rd) {
        rd.step(GROW_PER_FRAME); frame++;
        if (frame % 2 === 0 || rd.steps >= STEPS) readB();
        grown = Math.min(1, grown + .05);
        if (rd.steps >= STEPS) { growing = false; label(); opts.onReady && opts.onReady(); }
        dirty = true; again = true;
      }
      if (peel && peel.phase === "fall") {
        // it has come away: it drops out of the frame, turning a little, as a peeled strip would
        const pe = peel, s = (now - pe.t0) / 1000;
        pe.fly = { x: pe.drift * s, y: .5 * FALL * fh * s * s - pe.pop * s };
        pe.spin = pe.turn * (s * .9 + s * s * .6);
        if (pe.piv.y + pe.fly.y - pe.rad > fh + 10 || s > 4) { gone[pe.id] = 1; uploadGone(); peel = null; opts.onPeel && opts.onPeel(); }
        dirty = true; again = true;
      } else if (peel && peel.phase === "hand") {
        // the glue holds: the peel creeps towards the pointer, catching and slipping, never faster than STICK
        const pe = peel, dt = pe.last ? Math.min(.05, (now - pe.last) / 1000) : 0; pe.last = now;
        const dx = pe.T.x - pe.P.x, dy = pe.T.y - pe.P.y, gap = Math.hypot(dx, dy);
        if (gap > .3 && dt) {
          const grip = 1 - SLIP * (.5 + .5 * Math.sin(now / 140 + Math.sin(now / 53) * 2));
          const step = Math.min(gap, STICK * fw * dt * grip, gap * (1 - Math.exp(-6 * dt)) + .2);
          pe.P = { x: pe.P.x + dx / gap * step, y: pe.P.y + dy / gap * step }; setFold(pe);
          dirty = true;
        }
        again = true;
      } else if (peel && peel.phase === "nudge") {
        // the top folds down and lies back again
        const pe = peel, t = Math.min(1, (now - pe.t0) / NUDGE_MS), L = NUDGE * Math.sin(Math.PI * t) * (1 - .25 * t);
        pe.P = { x: pe.G.x, y: pe.G.y + L }; setFold(pe);
        if (t >= 1) peel = null;
        dirty = true; again = true;
      } else if (peel && peel.phase !== "hand") {
        const pe = peel, dur = SETTLE, t = Math.min(1, (now - pe.t0) / dur), e = easeOut(t);
        const L = lerp(pe.from, pe.to, e);
        pe.P = { x: pe.G.x + pe.u.x * L, y: pe.G.y + pe.u.y * L }; setFold(pe);
        if (t >= 1) {
          peel = null;
        }
        dirty = true; again = true;
      }
      if (dirty) { draw(); dirty = false; }
      if (again) kick();
    }

    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!W) return;
      gl.useProgram(prog); gl.bindVertexArray(vao);
      const bind = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U[name], unit); };
      bind(0, tB, "uB"); bind(1, tLab, "uLab"); bind(2, tGone, "uGone"); bind(3, ground.t, "uGround"); bind(4, pieces.t, "uPieces");
      gl.uniform4fv(U.uGM, cover(ground)); gl.uniform4fv(U.uPM, cover(pieces));
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uDpr, dpr); gl.uniform3f(U.uView, view.x, view.y, view.z); gl.uniform2f(U.uSize, fw, fh);
      gl.uniform2f(U.uGrid, W, H); gl.uniform1f(U.uCell, cell); gl.uniform1f(U.uThr, THRESH * B_SCALE);
      const pe = peel;
      gl.uniform1i(U.uPid, pe ? pe.id : -1);
      gl.uniform2f(U.uF, pe ? pe.F.x : 0, pe ? pe.F.y : 0); gl.uniform2f(U.uU, pe ? pe.u.x : 1, pe ? pe.u.y : 0);
      gl.uniform1f(U.uR, pe ? pe.R : 0); gl.uniform2f(U.uFly, pe ? pe.fly.x : 0, pe ? pe.fly.y : 0); gl.uniform1f(U.uFA, pe ? pe.fa : 1);
      gl.uniform1f(U.uDet, pe && pe.phase === "fall" ? 1 : 0);
      gl.uniform1f(U.uSpin, pe ? pe.spin : 0); gl.uniform2f(U.uPiv, pe ? pe.piv.x : 0, pe ? pe.piv.y : 0);
      gl.uniform1i(U.uHover, pe ? -1 : hover);
      gl.uniform2f(U.uPtr, fw ? ptr.x / fw * 2 - 1 : 0, fh ? ptr.y / fh * 2 - 1 : 0);
      gl.uniform1f(U.uGrown, Bv ? fade : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    Object.assign(api, {
      ok: true, layout, regrow, down, move, up,
      redraw() { dirty = true; kick(); },
      holes() { let n = 0; for (let i = 1; i <= nLab; i++) n += gone[i]; return n; },
      shapes() { return nLab; },
      setView(x, y, z) { view = { x, y, z }; dirty = true; kick(); },
      isGrowing: () => growing,
      peeling: () => !!peel,
      state: () => peel && { phase: peel.phase, fly: peel.fly, piv: peel.piv, rad: peel.rad, L: peel.L },   // for testing
      find(tx = fw / 2, ty = fh / 2, min = 40) {   // for testing: a point inside the shape nearest (tx, ty)
        let best = null, bd = Infinity;
        for (let i = 1; i < cells.length; i++) { if (gone[i] || cells[i].length < min) continue;
          for (const k of cells[i]) { const x = (k % W + .5) * cell, y = (((k / W) | 0) + .5) * cell, d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd && Bv[k] > THRESH * 1.4) { bd = d; best = { id: i, x, y }; } } }
        return best;
      }
    });
    return api;
  }
  return { create };
})();
