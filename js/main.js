/* =====================================================================
   TURNING POINT — page behaviour
   1. builds the text, menu and panels from js/content.js
   2. runs the opening sequence (pattern grows, title fades in in place,
      then text and menu)
   3. lays the pattern out as stacked "layers" (strips) on the grid
   4. opens sections in place (hash routing: #explore, #structure …)
   ===================================================================== */
(function () {
  "use strict";

  // ?draft — preview unsaved edits from the editor (admin/), kept in this browser only
  let SITE = window.SITE;
  const isDraft = /[?&]draft\b/.test(location.search);
  if (isDraft) {
    try { const d = localStorage.getItem("tp-draft"); if (d) SITE = JSON.parse(d); } catch (e) { /* fall back to published content */ }
  }
  const root = document.documentElement;
  // Motion speeds, from --speed and --pattern-speed at the top of css/style.css
  // (1 = as built, 0.5 = half as fast). T(ms): a duration at the current speed.
  const cssNum = (name, d) => { const v = parseFloat(getComputedStyle(root).getPropertyValue(name)); return v > 0 ? v : d; };
  const SPEED = cssNum("--speed", 1), PSPEED = cssNum("--pattern-speed", 1);
  const T = ms => ms / SPEED;
  const $ = (s, el = document) => el.querySelector(s);
  const frame = $("#frame"), canvas = $("#pattern"), stage = $("#stage"),
        sliver = $("#sliver"), side = $("#side"), sideHot = $("#sideHot"),
        titleEl = $("#title"), introEl = $("#intro"),
        navEl = $("#nav"), navList = $("#navList"), panel = $("#panel"), metaEl = $("#meta"),
        orgEl = $("#org"), markEl = $("#mark"),
        // the logos now sit on the opening page (below Enter); if they come back to the main page, the pattern clears round them
        logoEls = [orgEl, $("#biennale")].filter(Boolean);

  const mqMobile = matchMedia("(max-width: 820px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // fast out of the blocks, a slight overshoot, then settled (the strips' slide)
  const snapOut = t => { const c = 1.25; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const esc = s => String(s == null ? "" : s).replace(/"/g, "&quot;");

  /* Pattern density: 1 = original grain; 1.2 = 20% denser */
  let DENSITY = 1.3;
  // try another value without editing: …/index.html?density=1.4
  { const q = parseFloat(new URLSearchParams(location.search).get("density")); if (q > 0.3 && q < 4) DENSITY = q; }
  // phones: past ~1.5 the cuts get too thin to read on a small screen, and the grid gets heavy
  const DENSITY_PHONE_MAX = 1.5;

  /* =====================================================================
     1. Build static text
     ===================================================================== */
  if (isDraft) {
    const b = document.createElement("a");
    b.href = "admin/index.html"; b.className = "draft-badge"; b.textContent = "Draft preview — not published";
    document.body.appendChild(b);
  }
  document.title = `${SITE.title} — ${SITE.meta}`;

  const titleLink = $("#homeLink");
  titleLink.innerHTML = [...SITE.title].map((c, i) =>
    `<span class="ch" style="--i:${i}">${c === " " ? "&nbsp;" : c}</span>`).join("");

  metaEl.innerHTML = `<span class="meta__place">${SITE.meta || ""}</span>` +
    (SITE.socials || []).map(s => `<span class="sep">·</span><a href="${esc(s.url)}" target="_blank" rel="noopener">${s.label}</a>`).join("");

  introEl.innerHTML = (SITE.intro || []).map((p, i) => `<p style="--p:${i}">${p}</p>`).join("");

  // placed texts (added in admin/layout.html, words in content.js): css/layout.css positions each one
  // on wide screens; on phones the home page's ones follow the introduction
  const xparas = t => String(t || "").split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => `<div class="xp">${x}</div>`).join("");
  (SITE.texts || []).forEach(t => {
    frame.insertAdjacentHTML("beforeend", `<div class="xtext" data-xt="${esc(t.id)}" data-page="${esc(t.page || "home")}">${xparas(t.text)}</div>`);
    if ((t.page || "home") === "home") introEl.insertAdjacentHTML("beforeend", `<div class="xtext-m">${xparas(t.text)}</div>`);
  });

  // extra pattern areas drawn in admin/layout.html: css/layout.css names and places each one
  // (.xpat[data-pa="page:id"]); an empty element is made for each, and the pattern is tiled into it
  const patchEls = [];
  (function findPatches() {
    const ids = new Set();
    const walk = rules => { for (const r of rules) {
      if (r.cssRules) walk(r.cssRules);
      if (r.selectorText) for (const m of r.selectorText.matchAll(/\.xpat\[data-pa="([^"]+)"\]/g)) ids.add(m[1]);
    } };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) {} }
    ids.forEach(id => {
      const el = document.createElement("div");
      el.className = "xpat"; el.dataset.pa = id; el.dataset.page = id.split(":")[0]; el.setAttribute("aria-hidden", "true");
      frame.insertBefore(el, $("#stage")); patchEls.push(el);
    });
  })();

  const roll = txt => `<span class="roll">${[...txt].map((c, i) =>
    `<span class="ch" style="--i:${i}">${c}</span>`).join("")}</span>`;
  navList.innerHTML = SITE.sections.map((s, i) =>
    `<a class="nav__item" href="#${s.id}" data-go="${s.id}" style="--n:${i}">` +
    `<span class="nav__num">${ROMAN[i]}</span>${roll(s.label)}</a>`).join("");

  /* =====================================================================
     2. Pattern engine
     ===================================================================== */
  // theme: <html data-theme="mono"> (black and white on paper) or "color".
  // Try the other one without editing: …/index.html?theme=color
  const MONO = root.dataset.theme !== "color";
  // the colour version uses the blue recolouring of the steel (assets/img/texture-blue.jpg)
  const TEXTURE = MONO ? "assets/img/texture.jpg" : "assets/img/texture-blue.jpg";
  // The main pattern alone can wear another recolouring, set by <html data-palette> in index.html:
  // "riso" = pink, blue, black and white (assets/img/texture-riso.jpg, made by tools/make_riso_texture.py),
  // "blue" = the steel above. The menu hover and the rest of the site keep TEXTURE.
  const PALETTES = { riso: "assets/img/texture-riso.jpg", blue: "assets/img/texture-blue.jpg" };
  const MAIN_TEXTURE = MONO ? TEXTURE : (PALETTES[root.dataset.palette] || TEXTURE);
  const RIM = MONO ? .28 : 0;          // dark edge just outside each cut (0 = clean white cuts, as in the mockup)
  const rd = new TurningPattern(canvas, { texture: MAIN_TEXTURE, texturePx: 760 });
  if (!rd.ok) root.classList.add("no-webgl");

  // The layer behind is a pre-rendered, seamless tile (assets/img/pattern-tile.webp)
  // shown by CSS (#bgpat) — it costs nothing at runtime. JS only places it.
  const bgEl = $("#bgpat");
  rd.onTexture = () => requestRender();

  const S = {
    started: false,
    simTarget: 6600,
    fast: false,
    single: 0, singleT: 0,   // phones: layers merge into one band when a section is open
    gap: 0, gapT: 0,
    fill: 0, fillT: 0,
    twistIntro: 0, twistIntroT: 0,
    ptr: 0, ptrT: 0,
    ptrY: 0, ptrYT: 0,
    scroll: 0, scrollT: 0,
    turn: 0, turnT: 0,
    strips: [],
    busyUntil: 0,
    dirty: true
  };
  const N_DESKTOP = 7, N_MOBILE = 5;
  const LOGO_PAD = .25;      // white space kept round a logo with no --tp-pad of its own (the layout editor sets one), in modules (rounded out to the smaller squares)   // desktop: the 7 module rows of the home grid (css: rows 1–7)
  const makeStrips = (n, p = 0) => Array.from({ length: n }, () => ({ p, from: p, to: p, t0: 0, dur: 1, delay: 0 }));
  S.strips = makeStrips(N_DESKTOP);

  function placeCanvas() {
    const mobile = mqMobile.matches;
    const host = mobile ? stage : frame;
    if (canvas.parentNode !== host) host.prepend(canvas);
    if (bgEl && bgEl.nextElementSibling !== canvas) host.insertBefore(bgEl, canvas);   // the layer behind sits under the canvas
    // rows of the main pattern: set in the layout editor (--tp-rows), 7 by default
    const n = mobile ? N_MOBILE : clamp(Math.round(TP_TILES.fromStyle(stage, "stage").rows) || N_DESKTOP, 2, 14);
    if (n !== S.strips.length) {
      const p = (!mobile && current) ? 1 : 0;
      S.strips = makeStrips(n, p);
    }
    rd.ok && rd.resize();
    placeBg();
    placeWraps();
  }

  function startSim() {
    if (!rd.ok || S.started) return;
    const r = stage.getBoundingClientRect();
    const cell = clamp(r.width / 480, 1.6, 3.2) / (mqMobile.matches ? Math.min(DENSITY, DENSITY_PHONE_MAX) : DENSITY);
    const W = Math.min(800, Math.round(r.width / cell)), H = Math.min(800, Math.round(r.height / cell));
    if (!rd.start(Math.max(64, W), Math.max(64, H), cell)) { root.classList.add("no-webgl"); return; }
    S.started = true;
    S.seedPhase = 0;
    kick();
  }

  // spiral seeding: three arms that turn outwards from the centre
  function seedSpiral() {
    const s = rd.steps, W = rd.W, H = rd.H;
    const ARM_STEPS = 900;
    if (s < ARM_STEPS) {
      const t = s / ARM_STEPS;
      const R = t * Math.hypot(W, H) * .62;
      const a0 = t * Math.PI * 2.6 + (S.seedRot || 0);
      const cx = W * (S.seedCx ?? .5), cy = H * (S.seedCy ?? .5);   // a click on the pattern moves the centre
      for (let k = 0; k < 3; k++) {
        const a = a0 + k * Math.PI * 2 / 3;
        rd.seed(((cx + Math.cos(a) * R) % W + W) % W, ((cy + Math.sin(a) * R) % H + H) % H, 2.6 + t * 1.4, 1);
      }
    } else if (s < 2400) {
      for (let k = 0; k < 3; k++) {
        const i = ++S.seedPhase, ang = i * 2.39996, r = Math.sqrt(i / 120) * .5 * Math.hypot(W, H);
        const cx = W * (S.seedCx ?? .5), cy = H * (S.seedCy ?? .5);
        rd.seed(((cx + Math.cos(ang) * r) % W + W) % W, ((cy + Math.sin(ang) * r) % H + H) % H, 2.5, 1);
      }
    }
  }

  /* --------------------------------------------------------------------
     Strip layout
     desktop: stage (cols 1–2) ⇄ right-edge sliver, per-strip progress p
     phones : stage; with a section open the layers merge into one top band
     -------------------------------------------------------------------- */
  function relRect(el) {
    const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
  }

  /* The pattern areas are cut into squares by js/tiles.js (shared with the layout editor), each by
     the settings it carries in css/layout.css: steel, outlines or a mix; how many small squares are
     left empty and where; the shapes of the blocks; the scale; a new arrangement on each visit or a
     fixed one. With no settings, each kind of area keeps its defaults (TP_TILES.DEFAULTS). */
  const TILE_GAP = 0;                                     // gaps between blocks, × the original row gap
  const TILE_SUB = TP_TILES.SUB;                          // each square → TILE_SUB × TILE_SUB smaller squares
  const STEP_OUT = false;
  const gridUnits = (w, h, gap) => clamp(Math.round((w + gap) / (h + gap)), 1, 24);   // squares across the main area (same in the editor)
  // push one part as its kept smaller squares
  // clip: [left, right] edges beyond which nothing is drawn (the active area)
  // keepOut: rectangles (canvas px) left clear for the logos; sx: how far the row has slid
  let keepOut = [];
  let sliverHome = null;   // the strip's settings on the home page, kept while a section is open
  function pushSub(rects, x, y, w, h, keep, cols, rows, base, clip, sx = 0) {
    const cw = w / cols, ch = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (!keep[j * cols + i]) continue;
      // round the edges to whole pixels so neighbouring squares meet without seams
      let x0 = Math.round(x + i * cw), x1 = Math.round(x + (i + 1) * cw);
      const y0 = Math.round(y + j * ch), y1 = Math.round(y + (j + 1) * ch);
      if (keepOut.some(k => x0 + sx < k.x1 && x1 + sx > k.x0 && y0 < k.y1 && y1 > k.y0)) continue;
      if (clip) { x0 = Math.max(x0, clip[0]); x1 = Math.min(x1, clip[1]); if (x1 <= x0) continue; }
      rects.push(Object.assign({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, base));
    }
  }

  function layout() {
    if (!rd.ok || !S.started) return [];
    const mobile = mqMobile.matches;
    const home = relRect(stage);
    if (home.h < 1 || home.w < 1) return [];
    const n = S.strips.length, mid = (n - 1) / 2;
    const gapPx = S.gap * clamp(home.h * .0056, 2.5, 6) * TILE_GAP;
    const sh = (home.h - gapPx * (n - 1)) / n;
    const twist = S.twistIntro * 14 + S.ptr * 26;
    const px = S.ptr * 34, py = S.ptrY * 20;     // the steel layer follows the mouse
    const rects = [], sliverRects = [];
    const oxHome = d => -home.x + px + twist * d + S.turn * (1 + d * .12) + S.scroll * (.16 + d * .03);
    const oxSliver = d => -home.x + twist * d * 1.6 + S.turn * (1 - d * .12) - S.scroll * .1;

    // each row: where it is, how far it has slid away, and its pattern offset
    const rows = [];
    let g = gapPx, clip = null;
    if (mobile) {
      // the first layer grows to fill the band while the others fold away
      const q = S.single, w = i => (i === 0 ? 1 : 1 - q);
      let sumW = 0; for (let i = 0; i < n; i++) sumW += w(i);
      g = gapPx * (1 - q);
      const usable = home.h - g * (n - 1);
      let y = home.y;
      for (let i = 0; i < n; i++) {
        const h = usable * w(i) / sumW;
        rows.push({ y, h, shift: 0, ox: oxHome(i - mid * (1 - q)), oy: -home.y + py, m: 1, on: h > .5 });
        y += h + g;
      }
    } else {
      const sv = relRect(sliver);
      const su = Math.max(1, Math.round(sv.w / sh));
      clip = [Math.round(home.x), Math.round(sv.x + sv.w)];   // rows sliding away are cut at the active area's edges
      for (let i = 0; i < n; i++) {
        const d = i - mid, y = home.y + i * (sh + gapPx);
        // the strip starts a row lower (row 3 of the grid); its outline square sits at the top, by the links
        // in a section the strip turns to black outlines, row by row as the rows slide away
        // a row of the strip is drawn where the strip (.sliver) covers that row (css/layout.css can move it)
        const p = easeInOut(S.strips[i].p);
        // the plate slides out to the left, carrying its pattern with it
        const shift = p * (home.w + sh + 60);
        rows.push({ y, h: sh, shift, ox: oxHome(d) + shift, oy: -home.y + py * (1 - p), m: 1 - p, on: p <= .999 });
      }
      // the strip, cut by its own settings. In a section it takes that page's settings (outlines, by
      // default), row by row as the rows slide away; it is drawn where .sliver covers the rows
      const inPanel = root.classList.contains("is-panel");
      const sp = TP_TILES.fromStyle(sliver, inPanel ? "stripSection" : "strip");
      if (!inPanel) sliverHome = sp;
      const sPlan = q => TP_TILES.plan(Object.assign({}, q, { rows: n, cols: su, key: "sliver" })), scw = sv.w / su;
      for (const [plan, section] of [[sPlan(sliverHome || TP_TILES.DEFAULTS.strip), false], [sPlan(sp), true]]) for (const b of plan) for (const q of b.parts) {
        const a = q.r, z = q.r + q.rh - 1;
        if ((S.strips[a].p > .5) !== section) continue;
        const ya = home.y + a * (sh + gapPx), yz = home.y + z * (sh + gapPx);
        if (!(ya + sh / 2 > sv.y && yz + sh / 2 < sv.y + sv.h)) continue;
        pushSub(sliverRects, sv.x + q.c * scw, ya, q.cw * scw, yz + sh - ya, q.keep, q.cw * TILE_SUB, q.rh * TILE_SUB,
          { ox: oxSliver(a - mid), oy: -home.y, style: b.style, zoom: b.zoom });
      }
    }
    if (!mobile && markEl) {
      const mk = relRect(markEl);
      if (mk.w > 1) sliverRects.push({ x: Math.round(mk.x), y: Math.round(mk.y), w: Math.round(mk.w), h: Math.round(mk.h), ox: oxSliver(-mid), oy: -home.y, style: 1 });
    }
    const units = gridUnits(home.w, sh, gapPx);
    const uw = (home.w - gapPx * (units - 1)) / units;
    // the logos sit over the pattern: the smaller squares around each (to LOGO_PAD beyond it,
    // rounded out to whole smaller squares) are left empty; a clear zone that reaches an edge
    // of the area runs out to that edge, so a logo in a corner sits in a clean notch
    keepOut = [];
    if (!mobile) for (const el of logoEls) {
      // how far: the logo's own --tp-pad (set in the layout editor, css/layout.css), else LOGO_PAD
      const pm = parseFloat(getComputedStyle(el).getPropertyValue("--tp-pad"));
      const lg = relRect(el), sub = (uw + gapPx) / TILE_SUB, pad = (isFinite(pm) ? pm : LOGO_PAD) * (uw + gapPx);
      if (lg.w <= 1) continue;
      let x0 = home.x + Math.floor((lg.x - pad - home.x) / sub) * sub + 1, x1 = home.x + Math.ceil((lg.x + lg.w + pad - home.x) / sub) * sub - 1;
      let y0 = home.y + Math.floor((lg.y - pad - home.y) / sub) * sub + 1, y1 = home.y + Math.ceil((lg.y + lg.h + pad - home.y) / sub) * sub - 1;
      if (x0 <= home.x + 1) x0 = home.x - 1;
      if (x1 >= home.x + home.w - 1) x1 = home.x + home.w + 1;
      if (y0 <= home.y + 1) y0 = home.y - 1;
      if (y1 >= home.y + home.h - 1) y1 = home.y + home.h + 1;
      if (x1 > x0 && y1 > y0) keepOut.push({ x0, x1, y0, y1 });
    }
    for (const b of TP_TILES.plan(Object.assign({}, TP_TILES.fromStyle(stage, "stage"), { rows: n, cols: units, key: "stage" }))) {
      const row = rows[b.row];                   // a block moves with the row it starts in
      if (!row.on) continue;
      for (const q of b.parts) {
        const a = rows[q.r], z = rows[q.r + q.rh - 1];
        if (!a.on) continue;
        pushSub(rects, home.x + q.c * (uw + gapPx) - row.shift, a.y, q.cw * (uw + gapPx) - gapPx, z.y + z.h - a.y,
          q.keep, q.cw * TILE_SUB, q.rh * TILE_SUB,
          { ox: row.ox + px * row.m * (b.k - 1) + (b.dx || 0) * home.w, oy: row.oy + py * row.m * (b.k - 1) + (b.dy || 0) * home.h, style: b.style, zoom: b.zoom }, clip, row.shift);
      }
    }
    // the extra pattern areas: the same squares (one module each, rounded to fit), their own arrangement.
    // On the home page they slide out to the left with the row they sit beside when a section opens.
    if (!mobile) for (const pe of patchEls) {
      const r = relRect(pe);
      if (r.w < 2 || r.h < 2) continue;
      const isHome = pe.dataset.page === "home", unit = uw + gapPx;
      const cols = Math.max(1, Math.round((r.w + gapPx) / unit)), rws = Math.max(1, Math.round((r.h + gapPx) / unit));
      const cw = (r.w + gapPx) / cols, ch = (r.h + gapPx) / rws;
      let shift = 0, m = 1;
      if (isHome) {
        const row = rows[clamp(Math.floor((r.y + r.h / 2 - home.y) / (sh + gapPx)), 0, n - 1)];
        if (!row.on) continue;
        m = row.m; shift = (1 - m) * (r.x + r.w - home.x + 60);
      }
      for (const b of TP_TILES.plan(Object.assign({}, TP_TILES.fromStyle(pe, "area"), { rows: rws, cols, key: pe.dataset.pa }))) for (const q of b.parts)
        pushSub(rects, r.x + q.c * cw - shift, r.y + q.r * ch, q.cw * cw - gapPx, q.rh * ch - gapPx, q.keep, q.cw * TILE_SUB, q.rh * TILE_SUB,
          { ox: oxHome(0) + shift + px * m * (b.k - 1), oy: -home.y + py * m * (b.k - 1), style: b.style, zoom: b.zoom }, isHome ? clip : null, shift);
    }
    S.lastRects = rects.concat(sliverRects);
    return S.lastRects;                          // the strip last, so it draws in a batch of its own
  }

  // the intro text makes room for the two blocks that step out of the column
  // (the old layout; with the module grid nothing steps out, so it clears them)
  function placeWraps() {
    if (!STEP_OUT) { introEl.querySelectorAll("i.wrap").forEach(el => el.remove()); introEl.style.removeProperty("--lead-in"); return; }
    let w = introEl.querySelectorAll("i.wrap");
    if (!w.length) {
      introEl.insertAdjacentHTML("afterbegin", '<i class="wrap"></i><i class="wrap"></i><i class="wrap"></i>');
      w = introEl.querySelectorAll("i.wrap");
    }
    const set = (el, wd, ht) => { el.style.width = Math.max(0, wd) + "px"; el.style.height = Math.max(0, ht) + "px"; };
    const s = stage.getBoundingClientRect(), t = introEl.getBoundingClientRect();
    if (mqMobile.matches || s.height < 1) { w.forEach(el => set(el, 0, 0)); introEl.style.setProperty("--lead-in", "0px"); return; }
    const n = S.strips.length, g = clamp(s.height * .0056, 2.5, 6) * TILE_GAP, sh = (s.height - g * (n - 1)) / n;
    const units = gridUnits(s.width, sh, g), uw = (s.width - g * (units - 1)) / units;
    const top = t.top + parseFloat(getComputedStyle(introEl).paddingTop) - introEl.scrollTop;
    const wd = s.right + g + uw - t.left + 16, pad = 10;
    const hA = Math.max(0, s.top + sh + pad - top);
    const yB = s.top + (n - 2) * (sh + g) - pad;
    introEl.style.setProperty("--lead-in", Math.max(0, wd) + "px");   // the lead paragraph starts right of the top block
    set(w[0], wd, hA);
    set(w[1], 0, yB - top - hA);
    set(w[2], wd, sh + 2 * pad);
  }

  // the layer behind fills the content area — from the left edge to the right
  // strip, between the top and bottom of the strips. It never moves; the
  // opacity falls off across the gutter so it is fainter behind the text.
  function placeBg() {
    if (!bgEl) return;
    if (mqMobile.matches) { bgEl.style.cssText = ""; return; }
    const r = relRect(stage), sv = relRect(sliver), t = relRect(introEl);
    bgEl.style.left = r.x + "px";
    bgEl.style.top = r.y + "px";
    bgEl.style.width = Math.max(0, sv.x - 4 - r.x) + "px";
    bgEl.style.height = r.h + "px";
    bgEl.style.setProperty("--ramp-a", r.w + "px");
    bgEl.style.setProperty("--ramp-b", Math.max(r.w + 1, t.x - r.x + 8) + "px");
  }

  /* A click in the pattern area ripples a new pattern out from that point:
     inside RIPPLE_R the pattern changes character (lines ⇄ dots, direction,
     how strongly it aligns), and a ring sweeps outwards clearing the old one
     so the new one grows in behind it. The squares stay as they are. */
  const RIPPLE_R = .45;          // radius, as a share of the pattern's height (in simulation cells)
  const RIPPLE_STEPS = 2000;     // how long the ring takes to reach the edge (simulation steps)
  function patternPoint(e) {
    if (current || !S.started || !S.lastRects || !S.lastRects.length) return null;
    const c = canvas.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    const inArea = [stage, sliver, markEl, ...patchEls].some(el => { if (!el) return false; const r = relRect(el); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; });
    if (!inArea) return null;
    // the square under the click (or the nearest one, for an empty square) maps it into the pattern
    let best = null, bd = Infinity;
    for (const r of S.lastRects) {
      const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h), d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = r; }
    }
    const z = best.zoom || 1, W = rd.W, H = rd.H;
    return { x: (((x + (best.ox || 0)) * z / rd.cell) % W + W) % W, y: (((y + (best.oy || 0)) * z / rd.cell) % H + H) % H };
  }
  function rippleAt(pt) {
    const lines = Math.random() < .5;   // swing the new pattern towards lines or towards dots
    rd.ripple(pt.x, pt.y, RIPPLE_R * Math.min(rd.W, rd.H), {
      dotBias: lines ? -.25 - Math.random() * .35 : .2 + Math.random() * .4,
      anisotropy: .2 + Math.random() * .65,
      steps: RIPPLE_STEPS
    });
    S.simTarget = Math.max(S.simTarget, rd.steps + RIPPLE_STEPS + 1600);
    kick();
  }

  /* --------------------------------------------------------------------
     Animation loop (runs only while something moves)
     -------------------------------------------------------------------- */
  let raf = 0, last = 0;
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function requestRender() { S.dirty = true; kick(); }
  function busy(ms) { S.busyUntil = Math.max(S.busyUntil, performance.now() + ms); kick(); }

  function approach(key, rate, dt) {
    const t = S[key + "T"], v = S[key];
    const nv = v + (t - v) * (1 - Math.exp(-rate * dt));
    S[key] = Math.abs(t - nv) < 1e-3 ? t : nv;
    return S[key] !== v;
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let moving = false, simming = false;

    if (S.started && rd.steps < S.simTarget) {
      seedSpiral();
      // time-based pacing (~4200 steps/s), capped so slow GPUs stay responsive
      const n = S.fast ? 160 : clamp(Math.round(4200 * PSPEED * dt), 8, 140);
      rd.step(Math.min(n, S.simTarget - rd.steps));
      simming = true;
    }

    moving = approach("gap", 8 * SPEED, dt) || moving;
    moving = approach("fill", 2.4 * SPEED, dt) || moving;
    moving = approach("twistIntro", 4.5 * SPEED, dt) || moving;
    moving = approach("ptr", 4.5 * PSPEED, dt) || moving;
    moving = approach("ptrY", 4.5 * PSPEED, dt) || moving;
    moving = approach("scroll", 10 * PSPEED, dt) || moving;
    moving = approach("turn", 5.5 * PSPEED, dt) || moving;
    moving = approach("single", 8 * SPEED, dt) || moving;

    S.strips.forEach(s => {
      if (s.p === s.to) return;
      const t = clamp((now - s.t0 - s.delay) / s.dur, 0, 1);
      s.p = t >= 1 ? s.to : lerp(s.from, s.to, snapOut(t));
      moving = true;
    });

    if (simming || moving || S.dirty || now < S.busyUntil) {
      if (rd.ok && S.started) {
        if (mqMobile.matches) rd.resize();
        const fill = S.fast ? smooth(1200, 3600, rd.steps) : Math.max(smooth(4000, 6200, rd.steps), S.fill);
        rd.render(layout(), { fill, mono: MONO, rim: RIM });
      }
      S.dirty = false;
    }
    if (simming || moving || now < S.busyUntil) raf = requestAnimationFrame(tick);
  }

  function collapse(to) {
    const now = performance.now(), n = S.strips.length;
    S.strips.forEach((s, i) => {
      s.from = s.p; s.to = to; s.t0 = now;
      s.dur = T(420);
      s.delay = (to ? i : n - 1 - i) * T(18);
    });
    kick();
  }

  /* =====================================================================
     3. Opening sequence
     ===================================================================== */
  const waits = new Set();
  let skipping = false;
  const wait = ms => new Promise(res => {
    if (skipping) return res();
    const w = { res, id: setTimeout(() => { waits.delete(w); res(); }, ms) };
    waits.add(w);
  });
  const until = (fn, max) => new Promise(res => {
    const t0 = performance.now();
    (function poll() {
      if (skipping || fn() || performance.now() - t0 > max) return res();
      setTimeout(poll, 80);
    })();
  });
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  function skip() {
    if (skipping || !root.classList.contains("is-intro")) return;
    skipping = true;
    root.classList.add("is-skip");
    S.fast = true;
    S.gapT = S.gap = 1; S.twistIntroT = S.twistIntro = 1;
    root.classList.add("bg-in");
    startSim();
    waits.forEach(w => { clearTimeout(w.id); w.res(); });
    waits.clear();
    requestRender();
  }

  async function intro() {
    root.classList.add("is-intro");
    if (reduced) skipping = true;
    if (skipping) S.fast = true;

    // the pattern starts growing and the title fades in where it will stay
    await nextFrame();
    startSim();
    titleEl.classList.add("is-in");

    await until(() => !rd.ok || !S.started || rd.steps > 4200, 3200 / PSPEED);

    // layers separate and turn
    S.fillT = 1; S.gapT = 1; S.twistIntroT = 1; kick();
    root.classList.add("bg-in");
    introEl.classList.add("is-in");
    await wait(T(320));
    navEl.classList.add("is-in");
    metaEl.classList.add("is-in");
    logoEls.forEach(el => el.classList.add("is-in"));
    await wait(T(500));

    root.classList.remove("is-intro");
    titleEl.classList.add("is-settled");
    navEl.classList.add("is-settled");
    setTimeout(() => root.classList.remove("is-skip"), T(200));
  }

  /* =====================================================================
     4. Panels
     ===================================================================== */
  const fmtDate = (d, t) => {
    const dt = new Date(`${d}T${t || "00:00"}`);
    if (isNaN(dt)) return { day: "—", mon: d || "", wk: "", past: false };
    return {
      day: String(dt.getDate()).padStart(2, "0"),
      mon: dt.toLocaleString("en-GB", { month: "short" }) + " " + dt.getFullYear(),
      wk: dt.toLocaleString("en-GB", { weekday: "long" }),
      past: new Date(`${d}T23:59`) < new Date()
    };
  };

  let figN = 0;
  const cap = it => it.caption ? `<figcaption><span class="fig">fig. ${figN}</span>${it.caption}</figcaption>` : "";

  function cardHTML(it, k) {
    const live = !!it.href;
    const tag = live ? "a" : "div";
    const attrs = live ? `href="${esc(it.href)}"${it.newTab ? ` target="_blank" rel="noopener"` : ""}` : "";
    const go = live ? `${it.status ? it.status + " — " : ""}Enter <span class="arrow">→</span>` : (it.status || "Forthcoming");
    return `<${tag} class="card ${live ? "" : "is-disabled"}" ${attrs} style="--k:${k}">` +
      `<div class="media">${it.thumb ? `<img src="${esc(it.thumb)}" alt="" loading="lazy" draggable="false">` : ""}</div>` +
      `<span class="num">${it.index || String(k + 1).padStart(2, "0")}</span><h3>${it.title || ""}</h3><p>${it.text || ""}</p><span class="go">${go}</span></${tag}>`;
  }

  function railHTML(items) {
    const n = items.length;
    return `<div class="box rail span-4"><div class="rail__track">${items.map(cardHTML).join("")}</div>` +
      `<div class="rail__foot"><span class="rail__count">01 / ${String(n).padStart(2, "0")}</span>` +
      `<div class="rail__bar"><i></i></div>` +
      `<button class="rail__btn" type="button" data-dir="-1" aria-label="Previous">←</button>` +
      `<button class="rail__btn" type="button" data-dir="1" aria-label="Next">→</button></div></div>`;
  }

  function boxHTML(it) {
    const span = `span-${clamp(it.span || 1, 1, 4)}`;
    const ratio = it.ratio ? `style="--ratio:${esc(it.ratio)}"` : "";
    switch (it.type) {
      case "text":
        return `<article class="box box-text ${span}">${it.title ? `<h3>${it.title}</h3>` : ""}<div>${it.body || ""}</div></article>`;
      case "image":
        figN++;
        return `<figure class="box ${span}" ${ratio}><div class="media${/\.png$/i.test(it.src || "") ? " is-cutout" : ""}"><img src="${esc(it.src)}" alt="${esc(it.alt)}" loading="lazy" decoding="async"></div>${cap(it)}</figure>`;
      case "carousel": {
        const slides = (it.slides || []).filter(sl => sl.src);
        if (!slides.length) return "";
        const first = ++figN;
        figN += slides.length - 1;
        return `<figure class="box cz ${span}" data-fig="${first}" style="--ratio:${esc(it.ratio || "1800/1273")}">` +
          `<div class="media" tabindex="0" aria-roledescription="carousel" aria-label="${slides.length} images">` +
          `<div class="cz__track">${slides.map((sl, k) => `<div class="cz__slide" aria-label="${k + 1} of ${slides.length}"><img src="${esc(sl.src)}" alt="${esc(sl.alt)}" ${k ? 'loading="lazy"' : ""} decoding="async" draggable="false"></div>`).join("")}</div>` +
          `<div class="cz__dots">${slides.map((_, k) => `<i class="${k ? "" : "on"}"></i>`).join("")}</div></div>` +
          `<figcaption class="cz__foot"><div class="cz__cap"></div><span class="cz__count"></span>` +
          `<button class="cz__btn" type="button" data-dir="-1" aria-label="Previous image">←</button>` +
          `<button class="cz__btn" type="button" data-dir="1" aria-label="Next image">→</button></figcaption>` +
          `<script type="application/json">${JSON.stringify(slides.map(sl => sl.caption || "")).replace(/</g, "\\u003c")}</script></figure>`;
      }
      case "video": {
        figN++;
        const auto = it.autoplay ? "autoplay muted loop" : "controls";
        return `<figure class="box ${span}" ${ratio}><div class="media"><video src="${esc(it.src)}" ${it.poster ? `poster="${esc(it.poster)}"` : ""} ${auto} playsinline preload="metadata"></video></div>${cap(it)}</figure>`;
      }
      case "embed":
        figN++;
        return `<figure class="box ${span}" style="--ratio:${esc(it.ratio || "16/9")}"><div class="media"><iframe src="${esc(it.src)}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>${cap(it)}</figure>`;
      case "event": {
        const d = fmtDate(it.date, it.time);
        return `<article class="box event ${span} ${d.past ? "is-past" : ""}">` +
          `<div class="when"><span class="day">${d.day}</span><span class="mon">${d.mon}<br>${d.past ? "Past" : d.wk}${it.time || it.timeLabel ? ` · ${it.timeLabel || it.time}` : ""}</span></div>` +
          `<div class="what"><h3>${it.title || ""}</h3>${it.place ? `<p class="place">${it.place}</p>` : ""}` +
          `${it.medium || it.duration ? `<p class="facts">${[it.medium, it.duration].filter(Boolean).join(" · ")}</p>` : ""}<p>${it.text || ""}</p>${artistsHTML(it)}</div>` +
          `${it.signup && !d.past ? signupHTML(it) : it.link ? `<a class="act" href="${esc(it.link)}" target="_blank" rel="noopener">${it.linkLabel || "Details"} <span class="arrow">↗</span></a>` : "<span></span>"}</article>`;
      }
      case "credits":
        return `<dl class="box credits ${span}">${(it.groups || []).map(g =>
          `<div class="grp"><dt>${g.role || ""}</dt>${(g.names || []).map(n => `<dd>${n}</dd>`).join("")}</div>`).join("")}</dl>`;
      case "links":
        return `<div class="box box-links ${span}">${it.title ? `<h3>${it.title}</h3>` : ""}<ul>${(it.links || []).map(l =>
          `<li><a href="${esc(l.url)}" target="_blank" rel="noopener"><span>${l.label}</span><span class="arrow">↗</span></a></li>`).join("")}</ul></div>`;
      case "logos":   // logos in a row (the Credits page: the university's and the Biennale's)
        return logosHTML(it, `box ${span}`);
      default:
        return "";
    }
  }

  // an event's artists (a bio opens from each name) and its sign-up form: js/events.js works them
  function artistsHTML(it) {
    const list = (it.artists || []).filter(a => a.name);
    if (!list.length && !it.artistsNote) return "";
    const paras = s => String(s).split(/\n\s*\n/).map(p => `<p>${p}</p>`).join("");
    return `<div class="artists"><h4>Artists</h4><ul>${list.map(a => a.bio
      ? `<li><button class="artist__name" type="button" aria-expanded="false">${a.name}</button><div class="bio">${paras(a.bio)}</div></li>`
      : `<li>${a.name}</li>`).join("")}${it.artistsNote ? `<li class="artists__note">${it.artistsNote}</li>` : ""}</ul></div>`;
  }
  function signupHTML(it) {
    if (!SITE.signupUrl) return `<div class="signup-box"><h4>Sign up</h4><p>Sign-up opens soon.</p></div>`;
    return `<div class="signup-box"><h4>Sign up</h4><form class="signup" novalidate data-event="${esc(it.title)}" data-date="${esc(it.date)}">` +
      `<label>Name<input name="name" type="text" autocomplete="name" maxlength="120" required></label>` +
      `<label>Email<input name="email" type="email" autocomplete="email" maxlength="200"></label>` +
      `<label>Phone<input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>` +
      `<label class="signup__trap" aria-hidden="true">Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label>` +
      `<p class="signup__note">An email or a phone number is enough. We’ll use them only to contact you about this event.</p>` +
      `<button type="submit">Sign up</button><p class="signup__msg" role="status"></p></form></div>`;
  }

  function logosHTML(it, cls) {
    return `<div class="box-logos ${cls}">${it.title ? `<h3>${it.title}</h3>` : ""}<ul>${(it.logos || []).filter(l => l.src).map(l => {
      const img = `<img src="${esc(l.src)}" alt="${esc(l.alt)}" decoding="async">`;
      return `<li>${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${img}</a>` : img}</li>`;
    }).join("")}</ul></div>`;
  }

  // css/layout.css says so (--tp-logos: placed) when the layout editor places the logos one by one
  let placedLogos = "";
  const logosPlaced = () => !mqMobile.matches && getComputedStyle(root).getPropertyValue("--tp-logos").trim() === "placed";

  // an item placed in the layout editor carries its key, which css/layout.css uses to pin it
  const withKey = (html, key) => key ? html.replace(/^<(\w+) /, `<$1 data-key="${esc(key)}" `) : html;

  /* consecutive project boxes become one horizontally scrolling rail */
  function itemsHTML(items, horiz) {
    let out = "", run = [], prev = "";
    const flush = () => {
      if (!run.length) return;
      // a horizontal section is already a sideways strip: cards go straight in, full height
      out += horiz ? run.map((it, k) => cardHTML(it, k).replace('class="card', 'class="box card')).join("") : railHTML(run);
      run = [];
    };
    (items || []).forEach(it => {
      if (it.type === "project") run.push(it);
      // in a sideways section, logos join the box before them (the links, on Credits) and sit under it,
      // rather than taking a column of their own past the right edge
      // placed in the layout editor (wide screens): out of the flow, each logo where it was put (added after the rest)
      else if (it.type === "logos" && logosPlaced()) { flush(); placedLogos += logosHTML(it, "box is-placed"); }
      else if (horiz && it.type === "logos" && !run.length && prev === "links") out = out.replace(/<\/div>$/, logosHTML(it, "is-joined") + "</div>");
      else { flush(); out += withKey(boxHTML(it), it.key); }
      prev = it.type;
    });
    flush();
    return out;
  }

  let railX = 0;
  function initRail(rail) {
    const track = $(".rail__track", rail), bar = $(".rail__bar", rail), count = $(".rail__count", rail);
    const btns = rail.querySelectorAll(".rail__btn");
    const n = track.children.length;
    const step = () => (track.children[0]?.getBoundingClientRect().width || 300) + parseFloat(getComputedStyle(track).columnGap || 20);
    const update = () => {
      const max = Math.max(1, track.scrollWidth - track.clientWidth);
      const p = clamp(track.scrollLeft / max, 0, 1);
      bar.style.setProperty("--p", (p * 100).toFixed(2) + "%");
      const idx = clamp(Math.round(track.scrollLeft / step()) + 1, 1, n);
      count.textContent = `${String(idx).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      btns[0].disabled = track.scrollLeft < 2;
      btns[1].disabled = idx >= n;
      railX = track.scrollLeft;
      track.classList.toggle("is-scrolled", track.scrollLeft > 4);
      S.scrollT = (mqMobile.matches ? window.scrollY : panel.scrollTop) + railX * .5;
      kick();
    };
    track.addEventListener("scroll", update, { passive: true });
    btns.forEach(b => b.addEventListener("click", () => track.scrollBy({ left: step() * +b.dataset.dir, behavior: "smooth" })));

    // vertical wheel scrolls the rail sideways until it reaches an end
    let wheelT = 0;
    track.addEventListener("wheel", e => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const max = track.scrollWidth - track.clientWidth;
      if ((dx > 0 && track.scrollLeft < max - 1) || (dx < 0 && track.scrollLeft > 1)) {
        e.preventDefault();
        track.classList.add("is-drag");
        track.scrollLeft += dx;
        clearTimeout(wheelT);
        wheelT = setTimeout(() => track.classList.remove("is-drag"), 160);
      }
    }, { passive: false });

    // drag to scroll with a mouse (touch scrolls natively)
    let down = null, dragged = false;
    track.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = { x: e.clientX, s: track.scrollLeft }; dragged = false;
    });
    window.addEventListener("pointermove", e => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!dragged && Math.abs(dx) > 6) { dragged = true; track.classList.add("is-drag"); }
      if (dragged) track.scrollLeft = down.s - dx;
    });
    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = null;
      if (dragged) setTimeout(() => track.classList.remove("is-drag"), 0);
    });
    track.addEventListener("click", e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
    update();
  }

  function initCarousel(cz) {
    const view = $(".media", cz), track = $(".cz__track", cz), capEl = $(".cz__cap", cz),
          count = $(".cz__count", cz), dots = cz.querySelectorAll(".cz__dots i"), btns = cz.querySelectorAll(".cz__btn");
    let caps = [];
    try { caps = JSON.parse($("script", cz).textContent); } catch (e) { /* no captions */ }
    const n = track.children.length, fig0 = +cz.dataset.fig || 1;
    let at = 0;
    const show = (i, instant) => {
      at = clamp(i, 0, n - 1);
      if (instant) track.style.transition = "none";
      track.style.transform = `translateX(${-at * 100}%)`;
      if (instant) { void track.offsetWidth; track.style.transition = ""; }
      capEl.innerHTML = `<span><span class="fig">fig. ${fig0 + at}</span>${caps[at] || ""}</span>`;
      count.textContent = `${String(at + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      dots.forEach((d, k) => d.classList.toggle("on", k === at));
      btns[0].disabled = at === 0; btns[1].disabled = at === n - 1;
      // load the neighbour before it is needed
      const next = track.children[at + 1] && $("img", track.children[at + 1]);
      if (next) next.loading = "eager";
      S.turnT += 14; kick();      // a small turn of the strips with each slide
    };
    btns.forEach(b => b.addEventListener("click", () => show(at + +b.dataset.dir)));
    view.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
    });
    // drag / swipe
    let x0 = null, y0 = 0, dx = 0, horiz = null;
    view.addEventListener("pointerdown", e => {
      if (e.button) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; horiz = null;
    });
    view.addEventListener("pointermove", e => {
      if (x0 == null) return;
      dx = e.clientX - x0;
      if (horiz == null && (Math.abs(dx) > 8 || Math.abs(e.clientY - y0) > 8)) {
        horiz = Math.abs(dx) > Math.abs(e.clientY - y0);
        if (horiz) { try { view.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ } view.classList.add("is-drag"); }
      }
      if (horiz) track.style.transform = `translateX(calc(${-at * 100}% + ${dx}px))`;
    });
    const end = () => {
      if (x0 == null) return;
      view.classList.remove("is-drag");
      if (horiz) {
        const w = view.clientWidth;
        show(Math.abs(dx) > w * .15 ? at + (dx < 0 ? 1 : -1) : at);
      }
      x0 = null;
    };
    view.addEventListener("pointerup", end);
    view.addEventListener("pointercancel", end);
    show(0, true);
  }

  /* --------------------------------------------------------------------
     Horizontal sections (layout: "horizontal" in content.js, desktop only):
     the header stays put, everything else runs sideways at full height.
     -------------------------------------------------------------------- */
  // long text flows into columns; widen each text box to hold all of them
  function sizeHText() {
    panel.querySelectorAll(".htrack > .box-text").forEach(el => {
      el.style.width = ""; el.style.columnCount = "";
      if (mqMobile.matches) return;
      const colW = el.clientWidth;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      const n = Math.max(1, Math.round((el.scrollWidth + gap) / (colW + gap)));
      el.style.columnCount = n;
      el.style.width = (n * colW + (n - 1) * gap) + "px";
    });
  }

  function initHTrack() {
    const track = $(".htrack", panel), bar = $(".hfoot .rail__bar", panel);
    const btns = panel.querySelectorAll(".hfoot .rail__btn");
    if (!track) return;
    // lazy loading is unreliable inside a sideways scroller; there are few images, load them now
    track.querySelectorAll("figure > .media img, .cz__slide:first-child img, .card .media img").forEach(img => { img.loading = "eager"; });
    const update = () => {
      const max = Math.max(1, track.scrollWidth - track.clientWidth);
      bar.style.setProperty("--p", (clamp(track.scrollLeft / max, 0, 1) * 100).toFixed(2) + "%");
      btns[0].disabled = track.scrollLeft < 2;
      btns[1].disabled = track.scrollLeft > max - 2;
      S.scrollT = track.scrollLeft * .5;
      kick();
    };
    sizeHText();
    requestAnimationFrame(() => { sizeHText(); update(); });
    if (document.fonts) document.fonts.ready.then(() => { sizeHText(); update(); });
    track.addEventListener("scroll", update, { passive: true });
    btns.forEach(b => b.addEventListener("click", () =>
      track.scrollBy({ left: track.clientWidth * .7 * +b.dataset.dir, behavior: "smooth" })));
    // a vertical wheel scrolls sideways
    track.addEventListener("wheel", e => {
      if (mqMobile.matches) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      e.preventDefault();
      track.scrollLeft += d;
    }, { passive: false });
    track.addEventListener("keydown", e => {
      if (e.target.closest(".cz")) return;          // carousels use the arrows themselves
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        track.scrollBy({ left: track.clientWidth * .4 * (e.key === "ArrowRight" ? 1 : -1), behavior: "smooth" });
      }
    });
    // drag with a mouse (not on carousels, links or video)
    track.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button || e.target.closest(".cz .media, a, button, video, iframe")) return;
      hDrag = { track, x: e.clientX, s: track.scrollLeft, moved: false };
    });
    update();
  }
  let hDrag = null;
  window.addEventListener("pointermove", e => {
    if (!hDrag) return;
    const dx = e.clientX - hDrag.x;
    if (!hDrag.moved && Math.abs(dx) > 6) { hDrag.moved = true; hDrag.track.classList.add("is-drag"); }
    if (hDrag.moved) hDrag.track.scrollLeft = hDrag.s - dx;
  });
  window.addEventListener("pointerup", () => { if (hDrag) hDrag.track.classList.remove("is-drag"); hDrag = null; });

  // headings written in capitals in content.js are set in title case ("STRUCTURE & PROCESS" → "Structure & Process")
  const SMALL = /^(a|an|and|of|the|in|for|to|at|on|by|with)$/;
  const titleCase = t => t !== t.toUpperCase() ? t : t.toLowerCase().split(" ")
    .map((w, i) => i && SMALL.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  /* --------------------------------------------------------------------
     Feature sections (layout: "feature" in content.js, wide screens): one
     big image carousel on the left, the section's text in a column beside
     it. Click the image to look: it widens under a white veil and the text
     drops down out of the way (click again for the next image). Scroll to
     read: the text comes up and runs over the veiled edge of the image.
     Scrolling up past the top of the text goes back to the image.
     -------------------------------------------------------------------- */
  function featureHTML(sec) {
    // each image belongs to the text before it in content.js (images before the first text, to the first)
    const slides = [], texts = [];
    const part = () => Math.max(0, texts.length - 1);
    for (const it of sec.items || []) {
      if (it.type === "image") slides.push({ src: it.src, alt: it.alt, cap: it.caption, part: part() });
      else if (it.type === "carousel") (it.slides || []).forEach(x => slides.push({ src: x.src, alt: x.alt, cap: x.caption, part: part() }));
      else if (it.type === "video") slides.push({ video: it.src, poster: it.poster, cap: it.caption, part: part() });
      else if (it.type === "text") texts.push(`<section class="feat__part">${it.title ? `<h3>${it.title}</h3>` : ""}${it.body || ""}</section>`);
    }
    const caps = JSON.stringify(slides.map(x => [x.cap || "", x.part])).replace(/</g, "\\u003c");
    return `<div class="feat is-rest">` +
      `<div class="box feat__imgbox"><div class="feat__img" tabindex="0" role="group" aria-roledescription="carousel" aria-label="Images — click to look, arrow keys to move">` +
      `<div class="feat__track">${slides.map((x, i) => `<div class="feat__slide">${x.video
        ? `<video src="${esc(x.video)}" ${x.poster ? `poster="${esc(x.poster)}"` : ""} muted loop playsinline preload="metadata"></video>`
        : `<img src="${esc(x.src)}" alt="${esc(x.alt)}" loading="${i < 2 ? "eager" : "lazy"}" decoding="async" draggable="false">`}</div>`).join("")}</div>` +
      `<div class="feat__veil" aria-hidden="true"></div>` +
      `<h2 class="feat__title">${titleCase(sec.heading || sec.label)}</h2>` +
      `<div class="feat__foot"><span class="feat__count"></span>` +
      `<button class="feat__btn" type="button" data-dir="-1" aria-label="Previous image">←</button>` +
      `<button class="feat__btn" type="button" data-dir="1" aria-label="Next image">→</button><span class="feat__cap"></span></div>` +
      `<script type="application/json">${caps}</script></div></div>` +
      `<button class="feat__back" type="button" data-go="">Back</button>` +
      `<div class="box feat__text" tabindex="0"><div class="feat__inner">${texts.join("")}</div></div></div>`;
  }

  function initFeature(feat) {
    const img = $(".feat__img", feat), track = $(".feat__track", feat), txt = $(".feat__text", feat);
    const parts = [...feat.querySelectorAll(".feat__part")];
    const count = $(".feat__count", feat), capEl = $(".feat__cap", feat), btns = feat.querySelectorAll(".feat__btn");
    let meta = [];
    try { meta = JSON.parse($("script", img).textContent); } catch (e) { /* none */ }
    const n = track.children.length;
    const partOf = i => (meta[i] && meta[i][1]) || 0;
    let at = 0, state = "rest", upAcc = 0, auto = false;
    const setState = st => {
      if (st === state) return;
      state = st;
      feat.classList.remove("is-rest", "is-look", "is-read");
      feat.classList.add("is-" + st);
      S.turnT += 10; kick();        // a small turn of the strip with each change
    };
    // bring a text part to the top of the column (when looking, its start shows at the bottom)
    const toPart = k => {
      const el = parts[k];
      if (!el) return;
      auto = true;
      txt.scrollTo({ top: Math.max(0, el.offsetTop - parseFloat(getComputedStyle(el.parentNode).paddingTop)), behavior: "smooth" });
      clearTimeout(toPart.t); toPart.t = setTimeout(() => { auto = false; }, 700);
    };
    const show = (i, fromText) => {
      const was = partOf(at);
      at = (i + n) % n;
      track.style.transform = `translateX(${-at * 100}%)`;
      count.textContent = `${String(at + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      capEl.textContent = (meta[at] && meta[at][0]) || "";
      [...track.children].forEach((sl, k) => {
        const v = $("video", sl);
        if (v) { if (k === at) v.play().catch(() => {}); else v.pause(); }
        if (Math.abs(k - at) <= 1) { const im = $("img", sl); if (im) im.loading = "eager"; }
      });
      if (!fromText && partOf(at) !== was) toPart(partOf(at));
    };
    // click the image: look (the title fades, the text drops down) and the next image; drag to move.
    let x0 = null, dx = 0, dragged = false;
    img.addEventListener("pointerdown", e => { if (e.button || e.target.closest("button")) return; x0 = e.clientX; dx = 0; dragged = false; });
    img.addEventListener("pointermove", e => { if (x0 == null) return; dx = e.clientX - x0; if (Math.abs(dx) > 8) dragged = true; });
    img.addEventListener("pointerup", () => {
      if (x0 == null) return;
      x0 = null;
      if (dragged) { if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1)); setState("look"); return; }
      if (state === "look") show(at + 1); else { setState("look"); if (partOf(at) !== currentPart()) toPart(partOf(at)); }
    });
    btns.forEach(b => b.addEventListener("click", e => { e.stopPropagation(); setState("look"); show(at + +b.dataset.dir); }));
    // leaving the image while looking: the text slides back up, at the part for this image
    img.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && state === "look") setState("read"); });
    img.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setState("look"); show(at + (e.key === "ArrowRight" ? 1 : -1)); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setState("look"); }
    });
    txt.addEventListener("click", () => setState("read"));
    txt.addEventListener("focus", () => setState("read"));
    // which part is at the top of the column
    const currentPart = () => {
      const y = txt.scrollTop + txt.clientHeight * .25;
      let k = 0;
      parts.forEach((el, i) => { if (el.offsetTop <= y) k = i; });
      return k;
    };
    // scrolling anywhere in the section reads the text; up past its top goes back to the image
    feat.addEventListener("wheel", e => {
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0;
      if (!d) return;
      e.preventDefault();
      if (state === "look") { if (d > 0) setState("read"); return; }
      if (d < 0 && txt.scrollTop <= 0) {
        upAcc -= d;
        if (upAcc > 140) { upAcc = 0; setState("look"); }
        return;
      }
      upAcc = 0;
      setState("read");
      txt.scrollTop += d;
    }, { passive: false });
    // reading on into another part brings up that part's first image
    txt.addEventListener("scroll", () => {
      S.scrollT = txt.scrollTop * .5; kick();
      if (auto) return;
      const k = currentPart();
      if (k !== partOf(at)) { const i = meta.findIndex(m => m[1] === k); if (i >= 0) show(i, true); }
    }, { passive: true });
    show(0, true);
  }

  let io = null;
  function renderPanel(sec, waitMs) {
    figN = 0;
    railX = 0;
    const idx = SITE.sections.indexOf(sec);
    panel.style.setProperty("--wait", waitMs + "ms");
    // comingSoon (content.js): only the title and "Coming soon." — the boxes are kept for later
    const soon = !!sec.comingSoon;
    const horiz = sec.layout === "horizontal" && !soon;
    const feature = sec.layout === "feature" && !mqMobile.matches && !soon;
    panel.classList.toggle("is-h", horiz && !feature);
    // a sideways section of nothing but explorations: just the thumbnails (MOCK M5)
    panel.classList.toggle("is-cards", horiz && !feature && (sec.items || []).length > 0 && sec.items.every(it => it.type === "project"));
    panel.classList.toggle("is-feat", feature);
    panel.classList.toggle("is-soon", soon);
    panel.dataset.sec = sec.id;   // lets css/layout.css lay out one section on its own
    placedLogos = "";
    panel.innerHTML = feature ? featureHTML(sec) :
      `<header class="box phead"><h2>${titleCase(sec.heading || sec.label)}</h2>` +
      `<div class="phead__aside">${sec.lede && !soon ? `<p class="lede">${sec.lede}</p>` : "<span></span>"}` +
      `<button class="back" type="button" data-go="">Back</button></div></header>` +
      (horiz
        ? `<div class="htrack" tabindex="0">${itemsHTML(sec.items, true)}</div>` +
          `<div class="hfoot"><span class="hfoot__hint">Scroll</span><div class="rail__bar"><i></i></div>` +
          `<button class="rail__btn" type="button" data-dir="-1" aria-label="Back">←</button>` +
          `<button class="rail__btn" type="button" data-dir="1" aria-label="Forward">→</button></div>`
        : soon ? `<p class="box soon span-4">Coming soon.</p>` : itemsHTML(sec.items));
    if (placedLogos) panel.insertAdjacentHTML("beforeend", placedLogos);   // straight in the section, not in its scrolling track
    panel.scrollTop = 0;
    S.scrollT = 0;
    panel.querySelectorAll(".rail").forEach(initRail);
    panel.querySelectorAll(".cz").forEach(initCarousel);
    if (horiz) initHTrack();
    panel.querySelectorAll(".feat").forEach(initFeature);

    if (io) io.disconnect();
    io = new IntersectionObserver(entries => {
      let k = 0;
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", k++);
        e.target.classList.add("is-in");
        if (PATTERN_REVEAL.has(panel.dataset.sec)) e.target.querySelectorAll(".media").forEach((m, j) => patternReveal(m, T((k - 1) * 60 + j * 40)));
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    panel.querySelectorAll(".box").forEach(b => io.observe(b));
    // once the first boxes are in, later ones should not wait for the strips
    setTimeout(() => panel.style.setProperty("--wait", "0ms"), T(waitMs + 300));
  }

  /* Pictures that grow in through the reaction–diffusion pattern (assets/img/dissolve.webp) — the opening
     text's dissolve, run the other way: each picture gets its own filter, whose threshold sweeps from
     nothing shown to all of it; then the filter is removed. Sections listed here use it. */
  const PATTERN_REVEAL = new Set(["structure"]);
  const REVEAL_TILE = 1100;   // px the pattern is drawn at on pictures: larger = bolder, fewer blobs (the opening text uses 460)
  let revealN = 0;
  // the pattern is loaded up front: a filter whose image isn't there yet shows the picture unfiltered
  const dissolveImg = new Image(); dissolveImg.src = "assets/img/dissolve.webp";
  const dissolveReady = (dissolveImg.decode ? dissolveImg.decode() : Promise.resolve()).catch(() => {});
  function patternReveal(media, delay = 0) {
    if (reduced) { media.classList.add("is-shown"); return; }
    const id = "rdIn" + (++revealN);
    document.body.insertAdjacentHTML("beforeend",
      `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feImage href="assets/img/dissolve.webp" x="0" y="0" width="${REVEAL_TILE}" height="${REVEAL_TILE}" preserveAspectRatio="none" result="t"/><feTile in="t" result="tt"/>` +
      `<feComponentTransfer in="tt" result="m"><feFuncA type="linear" slope="30" intercept="-30"/></feComponentTransfer>` +
      `<feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>`);
    const svgEl = document.body.lastElementChild, fn = svgEl.querySelector("feFuncA");
    media.style.filter = `url(#${id})`;   // applied while still hidden, so its image is in place when it shows
    dissolveReady.then(() => setTimeout(() => requestAnimationFrame(() => {
      media.classList.add("is-shown");
      const t0 = performance.now(), DUR = T(650);
      (function step(now) {
        const k = Math.min(1, (now - t0) / DUR), e = k * k * (3 - 2 * k);
        fn.setAttribute("intercept", (-30 + 31.5 * e).toFixed(3));   // the pattern's peaks first, then everything
        if (k < 1) requestAnimationFrame(step); else { media.style.filter = ""; svgEl.remove(); }
      })(t0);
    }), delay + 60));
  }

  let current = "";
  let swapTimer = 0;

  function setActive(id) {
    navList.querySelectorAll(".nav__item").forEach(a => {
      const on = a.dataset.go === id;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  function open(id) {
    const sec = SITE.sections.find(s => s.id === id);
    if (!sec) return close();
    const was = current;
    current = id;
    setActive(id);
    clearTimeout(swapTimer);
    S.turnT += 90;              // every move turns the layers a little further
    busy(T(900));

    if (!was) {
      root.classList.add("is-panel");
      const mobile = mqMobile.matches;
      if (!mobile) collapse(1);
      renderPanel(sec, mobile ? 0 : 260);   // let the strips get going first (CSS scales it by --speed)
      if (mobile) { window.scrollTo({ top: 0 }); S.singleT = 1; }
    } else {
      panel.classList.add("is-leaving");
      swapTimer = setTimeout(() => {
        panel.classList.remove("is-leaving");
        renderPanel(sec, 0);
      }, T(150));
    }
    if (mqMobile.matches || !root.classList.contains("side-open")) panel.focus({ preventScroll: true });
    document.title = `${sec.label} — ${SITE.title}`;
  }

  function close() {
    if (!current) return;
    current = "";
    setActive("");
    hideSide(true);
    S.turnT -= 90;
    busy(T(900));
    panel.classList.add("is-leaving");
    S.singleT = 0;
    if (!mqMobile.matches) collapse(0);
    swapTimer = setTimeout(() => {
      root.classList.remove("is-panel");
      panel.classList.remove("is-leaving");
      panel.innerHTML = "";
    }, T(170));
    document.title = `${SITE.title} — ${SITE.meta}`;
  }

  function route() {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (id && id !== current) open(id);
    else if (!id) close();
  }

  function go(id) {
    if (id === current) id = "";
    if (id) location.hash = id;
    else {
      try { history.pushState("", document.title, location.pathname + location.search); }
      catch (e) { location.hash = ""; }
      route();
    }
  }

  /* --------------------------------------------------------------------
     Right-edge menu (desktop, section open)
     -------------------------------------------------------------------- */
  // true: in a section, hovering the right edge slides the menu back in. false: it stays away.
  const SIDE_MENU = false;
  root.classList.toggle("side-menu", SIDE_MENU);
  let sideT = 0;
  function showSide() {
    if (!SIDE_MENU || !current || mqMobile.matches) return;
    clearTimeout(sideT);
    if (!root.classList.contains("side-open")) { root.classList.add("side-open"); S.turnT += 24; kick(); }
  }
  function hideSide(now) {
    clearTimeout(sideT);
    const doHide = () => { if (root.classList.contains("side-open")) { root.classList.remove("side-open"); S.turnT -= 24; kick(); } };
    if (now) doHide(); else sideT = setTimeout(doHide, 280);
  }
  sideHot.addEventListener("mouseenter", showSide);
  sideHot.addEventListener("click", () => root.classList.contains("side-open") ? hideSide(true) : showSide());
  side.addEventListener("mouseenter", () => clearTimeout(sideT));
  [side, sideHot].forEach(el => el.addEventListener("mouseleave", e => {
    if (!current) return;
    const to = e.relatedTarget;
    if (to && (side.contains(to) || sideHot.contains(to))) return;
    hideSide(false);
  }));
  side.addEventListener("focusin", showSide);

  /* =====================================================================
     5. Events
     ===================================================================== */
  document.addEventListener("click", e => {
    if (root.classList.contains("is-intro")) { e.preventDefault(); skip(); return; }
    const a = e.target.closest("[data-go]");
    if (a) {
      e.preventDefault();
      go(a.dataset.go);
      // touch screens have no hover: tuck the menu away after a choice
      if (matchMedia("(hover: none)").matches) hideSide(true);
      return;
    }
    if (e.target.closest("#homeLink")) { e.preventDefault(); go(""); return; }
    if (!e.target.closest("a, button")) { const pt = patternPoint(e); if (pt) { rippleAt(pt); return; } }
    if (root.classList.contains("side-open") && !e.target.closest("#side, #sideHot")) hideSide(true);
  });
  document.addEventListener("keydown", e => {
    if (root.classList.contains("is-intro")) { skip(); return; }
    if (e.key === "Escape") {
      if (root.classList.contains("side-open")) hideSide(true);
      else if (current) go("");
    }
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);

  window.addEventListener("pointermove", e => {
    if (mqMobile.matches || e.pointerType === "touch") return;
    S.ptrT = (e.clientX / innerWidth - .5) * 2;
    S.ptrYT = (e.clientY / innerHeight - .5) * 2;
    kick();
  }, { passive: true });

  panel.addEventListener("scroll", () => {
    S.scrollT = panel.scrollTop + railX * .5;
    kick();
  }, { passive: true });
  window.addEventListener("scroll", () => {
    if (!mqMobile.matches) return;
    S.scrollT = window.scrollY + railX * .5;
    kick();
  }, { passive: true });

  let rzT = 0;
  function onResize() {
    if (panel.classList.contains("is-h")) requestAnimationFrame(sizeHText);
    if (!mqMobile.matches) { if (current) S.strips.forEach(s => { s.p = s.from = s.to = 1; }); }
    else root.classList.remove("side-open");
    S.single = S.singleT = current ? 1 : 0;
    placeCanvas();
    requestRender();
    clearTimeout(rzT);
    rzT = setTimeout(() => { placeCanvas(); requestRender(); }, 150);
  }
  window.addEventListener("resize", onResize);
  mqMobile.addEventListener("change", onResize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { rd.ok && rd.resize(); requestRender(); });
    ro.observe(stage);
  }

  /* =====================================================================
     6. A faint pattern grows under a resting cursor (or a tap on phones)
     ===================================================================== */
  (function idlePattern() {
    const ENABLED = false;           // switched off — set to true to bring it back
    const cv = document.getElementById("idle");
    if (!ENABLED || !cv || reduced) return;
    const SIZE = 380, CELL = 2, REST_MS = 2600, MAX_A = .6;
    const TINT = [0.79, 0.76, 0.72];
    let eng = null, state = "off", alpha = 0, target = 0, raf2 = 0, last2 = 0;
    let timer = 0, px = -1, py = -1, ox = 0, oy = 0;

    function engine() {
      if (eng) return eng.ok ? eng : null;
      eng = new TurningPattern(cv, { seed: 41, dotBias: .15, anisotropy: .45, threshold: .21 });
      if (!eng.ok || !eng.start(SIZE / CELL, SIZE / CELL, CELL)) { eng.ok = false; return null; }
      return eng;
    }
    function loop(now) {
      raf2 = 0;
      const dt = Math.min(.05, (now - last2) / 1000); last2 = now;
      alpha += (target - alpha) * (1 - Math.exp(-(target > alpha ? 1.6 : 3.5) * dt));
      if (state === "grow" && eng.steps < 2800 && !document.hidden) eng.step(7);
      eng.resize();
      eng.render([{ x: 0, y: 0, w: SIZE, h: SIZE, a: alpha }],
        { tint: TINT, invert: true, vignette: [SIZE / 2, SIZE / 2, SIZE / 2] });
      if (state === "fade" && alpha < .01) { state = "off"; cv.classList.remove("is-on"); return; }
      if (state !== "off") raf2 = requestAnimationFrame(loop);
    }
    function start(x, y) {
      if (root.classList.contains("is-intro") || !engine()) return;
      eng.clear();
      ox = x; oy = y;
      cv.style.transform = `translate(${Math.round(x - SIZE / 2)}px, ${Math.round(y - SIZE / 2)}px)`;
      const c = SIZE / CELL / 2;
      eng.seed(c, c, 3);
      for (let k = 0; k < 5; k++) eng.seed(c + Math.cos(k * 1.257) * 7, c + Math.sin(k * 1.257) * 7, 2);
      alpha = 0; target = MAX_A; state = "grow";
      cv.classList.add("is-on");
      if (!raf2) { last2 = performance.now(); raf2 = requestAnimationFrame(loop); }
    }
    function stop() {
      if (state === "off" || state === "fade") return;
      state = "fade"; target = 0;
      if (!raf2) { last2 = performance.now(); raf2 = requestAnimationFrame(loop); }
    }

    // mouse: rest for a moment and it begins; move away and it fades
    window.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX; py = e.clientY;
      if (state === "grow" && Math.hypot(px - ox, py - oy) > 8) stop();
      clearTimeout(timer);
      timer = setTimeout(() => start(px, py), REST_MS);
    }, { passive: true });
    document.addEventListener("mouseleave", () => { clearTimeout(timer); stop(); });
    // scrolling with the wheel is not resting
    window.addEventListener("wheel", () => {
      stop(); clearTimeout(timer);
      if (px >= 0) timer = setTimeout(() => start(px, py), REST_MS);
    }, { passive: true });
    window.addEventListener("blur", () => { clearTimeout(timer); stop(); });

    // touch: a tap on an empty spot starts it there
    let down = null;
    window.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") down = { x: e.clientX, y: e.clientY }; }, { passive: true });
    window.addEventListener("pointerup", e => {
      if (e.pointerType === "mouse" || !down) return;
      const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10;
      down = null;
      if (!tap || e.target.closest("a, button, input, textarea, select, video, iframe, .media, .rail__track, .nav")) return;
      start(e.clientX, e.clientY);
    }, { passive: true });
    window.addEventListener("scroll", () => { if (down === null) stop(); }, { passive: true });
  })();

  /* =====================================================================
     7. Menu hover (desktop): a reaction-diffusion pattern spreads through
     the word from the cursor — the letters fill with the blue steel, cut by
     white channels. A small second simulation on its own canvas over the
     menu, blended "lighten" so it shows only inside the black letters.
     ===================================================================== */
  (function hoverPattern() {
    const CELL_EM = 1 / 70;          // simulation cell as a share of the menu's font size (smaller = finer)
    const SPREAD = 800 * PSPEED;     // px per second the pattern spreads out from the cursor
    const SEED_R = 3;                // size of each seed (simulation cells)
    const SEED_GAP = .3;             // spacing of the seeds sown over a word, as a share of its height
    if (reduced || MONO || !navEl || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const cv = document.createElement("canvas");
    cv.className = "hoverpat";
    cv.setAttribute("aria-hidden", "true");
    navEl.appendChild(cv);
    let eng = null, key = "", cell = 1, raf3 = 0, last3 = 0, budget = 0;
    const st = new Map();            // item → { a: opacity, on, t0, x, y (entry point), px, py (cursor) }

    function engine() {
      if (mqMobile.matches || current) return null;
      const fs = parseFloat(getComputedStyle(navEl).fontSize) || 40;
      cell = fs * CELL_EM;
      const W = Math.round(cv.clientWidth / cell), H = Math.round(cv.clientHeight / cell);
      if (W < 8 || H < 8) return null;
      const k = W + "x" + H;
      if (!eng) {
        eng = new TurningPattern(cv, { texture: TEXTURE, texturePx: fs * 7, seed: 23, dotBias: -.1, anisotropy: .55, threshold: .3 });
        if (!eng.ok) return null;
        eng.onTexture = () => kick3();
      }
      if (!eng.ok) return null;
      if (k !== key) { if (!eng.start(W, H, cell)) { eng.ok = false; return null; } key = k; }
      eng.resize();
      return eng;
    }
    const box = el => {
      const c = cv.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = r.height * .08;
      return { x: r.left - c.left - pad, y: r.top - c.top, w: r.width + 2 * pad, h: r.height };
    };
    // wipe a word's box clean (−2: forget it was grown, so it is plain black again)
    function erase(b) {
      const rad = b.h * .8 / cell, step = rad * 1.15;
      for (let x = b.x / cell; x < (b.x + b.w) / cell + step; x += step) eng.seed(x, (b.y + b.h / 2) / cell, rad, -2);
    }
    function enter(el, e) {
      const E = engine();
      if (!E) return;
      const b = box(el), c = cv.getBoundingClientRect();
      const fading = [...st.entries()].some(([k, o]) => k !== el && o.a > .01);
      if (fading) erase(b); else E.clear();
      const x = e.clientX - c.left, y = e.clientY - c.top;
      // seeds sown over the whole word (a jittered grid), queued a few each frame
      const sow = [], gap = SEED_GAP * b.h;
      for (let sy = b.y + gap / 2; sy < b.y + b.h; sy += gap)
        for (let sx = b.x + gap / 2; sx < b.x + b.w; sx += gap)
          sow.push([(sx + (Math.random() - .5) * gap) / cell, (sy + (Math.random() - .5) * gap) / cell]);
      sow.sort((p, q) => Math.hypot(p[0] * cell - x, p[1] * cell - y) - Math.hypot(q[0] * cell - x, q[1] * cell - y));
      st.set(el, { a: (st.get(el) || {}).a || 0, on: true, t0: performance.now(), x, y, px: x, py: y, sow });
      budget = 3000;                 // simulation steps to run after each hover (then it holds still)
      kick3();
    }
    function leave(el) { const o = st.get(el); if (o) { o.on = false; kick3(); } }
    function kick3() { if (!raf3) { last3 = performance.now(); raf3 = requestAnimationFrame(loop); } }

    function loop(now) {
      raf3 = 0;
      if (!eng || !eng.ok) return;
      const dt = Math.min(.05, (now - last3) / 1000); last3 = now;
      let alive = false;
      const rects = [];
      for (const [el, o] of st) {
        const b = box(el);
        o.a += ((o.on ? 1 : 0) - o.a) * (1 - Math.exp(-(o.on ? 16 : 9) * SPEED * dt));
        if (o.on) {
          for (let k = 0; k < 24 && o.sow.length; k++) eng.seed(...o.sow.shift(), SEED_R);
          eng.seed(o.px / cell, o.py / cell, SEED_R);   // and under the cursor as it moves
        }
        if (!o.on && o.a < .01) { erase(b); st.delete(el); continue; }
        alive = true;
        // shown inside a circle that widens from where the cursor came in
        const R = (now - o.t0) / 1000 * SPREAD;
        rects.push({ x: b.x, y: b.y, w: b.w, h: b.h, a: o.a, vig: R < Math.hypot(b.w, b.h) * 1.3 ? [o.x, o.y, R + 1] : null });
      }
      if (budget > 0 || eng.seeds.length) {
        const n = Math.max(1, Math.min(budget, clamp(Math.round(3200 * PSPEED * dt), 8, 60)));
        eng.step(n); budget -= n;
      }
      // white where the pattern cuts, the blue steel where it has grown, nothing elsewhere
      eng.render([], {});
      for (const r of rects) {
        const v = r.vig ? { vignette: r.vig } : {};
        eng.render([r], Object.assign({ tint: [1, 1, 1], invert: true, clear: false }, v));
        eng.render([r], Object.assign({ clear: false, rim: 0 }, v));
      }
      if (alive) raf3 = requestAnimationFrame(loop);
    }

    navList.querySelectorAll(".nav__item").forEach(el => {
      el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") enter(el, e); });
      el.addEventListener("pointerleave", () => leave(el));
      el.addEventListener("pointermove", e => {
        const o = st.get(el); if (!o) return;
        const c = cv.getBoundingClientRect(); o.px = e.clientX - c.left; o.py = e.clientY - c.top;
      });
    });
  })();

  /* =====================================================================
     Go
     ===================================================================== */
  placeCanvas();
  const startHash = location.hash.replace(/^#/, "");
  const begin = () => {
    if (startHash) skipping = true;      // deep link: skip the long intro
    placeBg();
    intro().then(() => { if (startHash) route(); });
  };
  const fontsReady = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]) : Promise.resolve();

  // The opening text comes before everything: no pattern, no title, until Enter.
  // It is skipped on deep links (#explore …) and once seen in this browser tab (?opening shows it anyway).
  const pre = SITE.preface;
  let seen = false;
  try { seen = sessionStorage.getItem("tp-preface") === "1"; } catch (e) {}
  if (/[?&]opening\b/.test(location.search)) seen = false;   // …/index.html?opening shows it again, however often it was seen
  if (pre && (pre.lead || (pre.paragraphs || []).length) && !startHash && !seen) {
    const el = document.createElement("div");
    el.className = "preface"; el.id = "preface";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Introduction");
    const paras = (pre.paragraphs || []).flatMap(p => String(p || "").split(/\n\s*\n/)).map(p => p.trim()).filter(Boolean);   // a blank line starts a new paragraph
    // its parts: each placed on the grid by the layout editor ("Opening page", css/layout.css), or in a column
    // as style.css lays them out. The two logos sit below the Enter button (they are not on the main page).
    const n = paras.length;
    el.innerHTML = (pre.lead ? `<p class="preface__lead">${pre.lead}</p>` : "") +
      `<div class="preface__text">` + paras.map((p, i) => `<p style="--p:${i + 1}">${p}</p>`).join("") + `</div>` +
      `<button class="preface__go" type="button" style="--p:${n + 1}">${pre.button || "Enter"} <span class="arrow">→</span></button>` +
      `<div class="preface__logos">` +
      `<span class="preface__org" style="--p:${n + 2}"><img src="assets/img/anu-logo.png" alt="Anant National University" width="560" height="224"></span>` +
      `<span class="preface__biennale" style="--p:${n + 2.5}"><img src="assets/img/india-biennale-logo.webp" alt="The India Biennale '26 — Art, Architecture, Design. Government of India, Ministry of Culture" width="1459" height="1005"></span>` +
      `</div>` +
      // the exit: the text is eaten away along a reaction-diffusion pattern (assets/img/dissolve.webp:
      // an alpha map; the text survives where it is above a threshold that climbs from 0 to 1)
      `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="dissolve" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feImage href="assets/img/dissolve.webp" x="0" y="0" width="460" height="460" preserveAspectRatio="none" result="t"/><feTile in="t" result="tt"/>` +
      `<feComponentTransfer in="tt" result="m"><feFuncA type="linear" slope="30" intercept="1"/></feComponentTransfer>` +
      `<feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>`;
    document.body.appendChild(el);
    const go = el.querySelector(".preface__go");
    fontsReady.then(() => requestAnimationFrame(() => { el.classList.add("is-in"); go.focus({ preventScroll: true }); }));
    go.addEventListener("click", () => {
      try { sessionStorage.setItem("tp-preface", "1"); } catch (e) {}
      // the pattern starts growing underneath at once, and the text dissolves into it
      el.classList.add("is-leaving");
      begin();
      const parts = el.querySelectorAll(".preface__lead, .preface__text, .preface__go, .preface__org, .preface__biennale"), fn = el.querySelector("feFuncA");
      if (reduced || !fn) { el.remove(); return; }
      parts.forEach(q => { q.style.filter = "url(#dissolve)"; });
      const t0 = performance.now(), DUR = T(250);   // the opening text dissolves quickly (½ s at --speed .5; it was 3 s)
      (function step(now) {
        const k = Math.min(1, (now - t0) / DUR), th = k * k * (3 - 2 * k) * 1.04 - .02;
        fn.setAttribute("intercept", (.5 - 30 * th).toFixed(3));
        if (k < 1) requestAnimationFrame(step); else el.remove();
      })(t0);
    }, { once: true });
  } else fontsReady.then(begin);
})();
