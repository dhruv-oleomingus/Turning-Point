/* =====================================================================
   explorations/confluence/art.js — the picture behind the surface.
   A view of Delhi at dusk, cut from layers of paper: sky, far city, the
   tomb on its plinth, the two rivers meeting, the four turning columns,
   trees, and reeds in front. Each layer is drawn once into its own canvas,
   wider than the frame, and slides sideways with the pointer, the nearer
   the more (DEPTH) — an aggressive parallax that makes the scraps of it
   seen through the holes swim against each other.

   To use painted layers instead: give a layer a `src` (a PNG, transparent
   round its shapes, at least the frame's width × (1 + 2 × its depth) wide)
   and it is drawn in place of the drawn one.

   TPArt.build(w, h) → { draw(ctx, mx, my) }   mx, my: pointer, −1 … 1
   ===================================================================== */
window.TPArt = (function () {
  "use strict";

  // how far each layer slides, as a share of the frame's width, from the centre to an edge of the pointer's travel
  const LAYERS = [
    { name: "sky",     depth: .02, src: null },
    { name: "far",     depth: .07, src: null },
    { name: "tomb",    depth: .13, src: null },
    { name: "rivers",  depth: .2,  src: null },
    { name: "columns", depth: .3,  src: null },
    { name: "trees",   depth: .42, src: null },
    { name: "reeds",   depth: .58, src: null }
  ];
  const LIFT = .12;   // the up-and-down share of that slide

  // dusk over red sandstone and white marble, green banks, turquoise water: warm and light, so each
  // scrap seen through a hole reads against the blue foil
  const C = {
    skyTop: "#5d82c6", skyMid: "#e7b9a6", skyLow: "#f4a26c", sun: "#fff3d8", cloud: "rgba(255,244,232,.5)",
    haze: "#c6a2b2", far: "#a27b98", tomb: "#bb5632", tombDark: "#963f20", arch: "#5b2413", marble: "#f3eee5", marbleShade: "#d9cfc2",
    ground: "#3d6a4b", river: "#56bcc4", riverHi: "#ecfdff", riverLo: "#2b8794",
    rust: "#a9481f", rustDark: "#6b2a10", rustHi: "#e28a52",
    tree: "#24503a", treeHi: "#3d7d52", reed: "#1c3323", reedHi: "#2f5537"
  };

  // a small seeded random, so the picture is the same each time
  function rnd(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

  /* ---------- the layers: each draws into a canvas lw × h (the frame's h), with the frame's centre at lw / 2 ---------- */
  const DRAW = {
    sky(g, lw, h, w) {
      const gr = g.createLinearGradient(0, 0, 0, h * .72);
      gr.addColorStop(0, C.skyTop); gr.addColorStop(.55, C.skyMid); gr.addColorStop(1, C.skyLow);
      g.fillStyle = gr; g.fillRect(0, 0, lw, h);
      const sx = lw / 2 + w * .16, sy = h * .5, sr = h * .085;
      const halo = g.createRadialGradient(sx, sy, sr * .8, sx, sy, sr * 4);
      halo.addColorStop(0, "rgba(255,226,180,.55)"); halo.addColorStop(1, "rgba(255,226,180,0)");
      g.fillStyle = halo; g.fillRect(0, 0, lw, h);
      g.fillStyle = C.sun; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
      // thin bands of cloud, cut paper
      const r = rnd(3);
      g.fillStyle = C.cloud;
      for (let i = 0; i < 16; i++) {
        const y = h * (.06 + r() * .46), x = r() * lw, len = w * (.12 + r() * .3), th = h * (.008 + r() * .014);
        g.beginPath(); g.ellipse(x, y, len / 2, th, 0, 0, Math.PI * 2); g.fill();
      }
      // kites
      const KITE = ["#d9483b", "#2f6fb3", "#f2c14e", "#3a8f5c", "#8e3b8a"];
      for (let i = 0; i < 11; i++) {
        g.fillStyle = KITE[i % KITE.length];
        const x = lw / 2 + (r() - .5) * w * 1.3, y = h * (.08 + r() * .34), s = h * (.01 + r() * .01);
        g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * .8, y); g.lineTo(x, y + s * 1.1); g.lineTo(x - s * .8, y); g.closePath(); g.fill();
      }
    },

    far(g, lw, h, w) {
      const r = rnd(11), base = h * .62;
      // haze hills
      g.fillStyle = C.haze; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= lw; x += 12) g.lineTo(x, base - h * (.03 + .02 * Math.sin(x / w * 5) + .012 * Math.sin(x / w * 17 + 2)));
      g.lineTo(lw, h); g.closePath(); g.fill();
      // the city's far edge: blocks, domes and a fluted tower
      g.fillStyle = C.far;
      let x = 0;
      while (x < lw) {
        const bw = w * (.012 + r() * .04), bh = h * (.015 + r() * .05);
        g.fillRect(x, base - bh, bw, h - base + bh);
        if (r() < .25) { g.beginPath(); g.arc(x + bw / 2, base - bh, bw * .42, Math.PI, 0); g.fill(); }
        x += bw + w * r() * .01;
      }
      const tx = lw / 2 - w * .3, tb = base, th = h * .3, tw = w * .022;   // a tall fluted tower, in bands
      g.fillStyle = "#b9705a"; g.beginPath(); g.moveTo(tx - tw, tb); g.lineTo(tx - tw * .45, tb - th); g.lineTo(tx + tw * .45, tb - th); g.lineTo(tx + tw, tb); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.12)";
      for (let k = 1; k < 5; k++) { const yy = tb - th * k / 5, ww = tw * (1 - .55 * k / 5); g.fillRect(tx - ww - 2, yy - h * .004, ww * 2 + 4, h * .008); }
    },

    tomb(g, lw, h, w) {
      const cx = lw / 2 - w * .05, base = h * .67, pw = w * .44, ph = h * .07;
      g.fillStyle = C.tombDark; g.fillRect(cx - pw / 2, base - ph, pw, ph + h);   // the plinth
      g.fillStyle = C.arch;
      const n = 11, aw = pw / n;
      for (let i = 0; i < n; i++) { const ax = cx - pw / 2 + i * aw + aw * .22, w2 = aw * .56; g.beginPath(); g.moveTo(ax, base); g.lineTo(ax, base - ph * .45); g.quadraticCurveTo(ax + w2 / 2, base - ph * .95, ax + w2, base - ph * .45); g.lineTo(ax + w2, base); g.fill(); }
      const bw = pw * .5, bh = h * .13;   // the hall
      g.fillStyle = C.tomb; g.fillRect(cx - bw / 2, base - ph - bh, bw, bh);
      g.fillStyle = C.arch;
      const iw = bw * .22; g.beginPath(); g.moveTo(cx - iw / 2, base - ph); g.lineTo(cx - iw / 2, base - ph - bh * .6); g.quadraticCurveTo(cx, base - ph - bh * 1.02, cx + iw / 2, base - ph - bh * .6); g.lineTo(cx + iw / 2, base - ph); g.fill();
      for (const s of [-1, 1]) { const ax = cx + s * bw * .32 - iw * .3; g.beginPath(); g.moveTo(ax, base - ph); g.lineTo(ax, base - ph - bh * .45); g.quadraticCurveTo(ax + iw * .3, base - ph - bh * .75, ax + iw * .6, base - ph - bh * .45); g.lineTo(ax + iw * .6, base - ph); g.fill(); }
      // the dome on its drum, and the finial
      const dy = base - ph - bh, dr = bw * .3;
      g.fillStyle = C.marble; g.fillRect(cx - bw / 2, base - ph - bh, bw, h * .008); g.fillRect(cx - bw / 2, base - ph - h * .008, bw, h * .008);   // marble bands
      g.fillStyle = C.marbleShade; g.fillRect(cx - dr * .9, dy - h * .03, dr * 1.8, h * .03);
      g.fillStyle = C.marble; g.beginPath(); g.moveTo(cx - dr, dy - h * .03); g.bezierCurveTo(cx - dr * 1.08, dy - h * .03 - dr * 1.25, cx + dr * 1.08, dy - h * .03 - dr * 1.25, cx + dr, dy - h * .03); g.closePath(); g.fill();
      g.fillStyle = C.marbleShade; g.beginPath(); g.moveTo(cx + dr * .15, dy - h * .03); g.bezierCurveTo(cx + dr * .5, dy - h * .03 - dr * 1.1, cx + dr * 1.08, dy - h * .03 - dr * 1.0, cx + dr, dy - h * .03); g.closePath(); g.fill();
      g.fillStyle = "#c99a3c"; g.fillRect(cx - 1.5, dy - h * .03 - dr * .95 - h * .045, 3, h * .05);
      // chhatris on the corners, marble domes on sandstone
      for (const s of [-1, 1]) {
        const kx = cx + s * bw * .44, ky = base - ph - bh, kr = bw * .07;
        g.fillStyle = C.tomb; g.fillRect(kx - kr, ky - h * .035, kr * 2, h * .035);
        g.fillStyle = C.marble; g.beginPath(); g.arc(kx, ky - h * .035, kr * 1.05, Math.PI, 0); g.fill();
      }
      // low trees along the plinth
      const r = rnd(21); g.fillStyle = C.ground;
      for (let i = 0; i < 26; i++) { const x = r() * lw, rr = h * (.02 + r() * .035); g.beginPath(); g.arc(x, base + h * .01, rr, Math.PI, 0); g.fill(); }
      g.fillRect(0, base + h * .01, lw, h);
    },

    rivers(g, lw, h, w) {
      const top = h * .7;
      g.fillStyle = C.ground; g.fillRect(0, top, lw, h - top);
      // two streams meeting below the tomb, and running on together towards the front
      const cx = lw / 2 + w * .04, my = h * .82;
      const stream = (x0, y0, wid0) => {
        g.beginPath();
        g.moveTo(x0 - wid0, y0); g.bezierCurveTo(x0 - wid0, y0 + h * .05, cx - w * .06, my - h * .04, cx - w * .07, my);
        g.lineTo(cx + w * .07, my); g.bezierCurveTo(cx + w * .06, my - h * .04, x0 + wid0, y0 + h * .05, x0 + wid0, y0);
        g.closePath(); g.fill();
      };
      g.fillStyle = C.riverLo; stream(lw / 2 - w * .55, top + 2, w * .07); stream(lw / 2 + w * .6, top + 2, w * .09);
      g.beginPath(); g.moveTo(cx - w * .07, my); g.bezierCurveTo(cx - w * .12, h * .9, cx - w * .3, h * .95, cx - w * .45, h * 1.02);
      g.lineTo(cx + w * .4, h * 1.02); g.bezierCurveTo(cx + w * .25, h * .95, cx + w * .12, h * .9, cx + w * .07, my); g.closePath(); g.fill();
      g.fillStyle = C.river; stream(lw / 2 - w * .55, top + 6, w * .05); stream(lw / 2 + w * .6, top + 6, w * .066);
      // where they meet: the light on the water, in strokes
      const r = rnd(31); g.strokeStyle = C.riverHi; g.lineCap = "round";
      for (let i = 0; i < 70; i++) {
        const t = r(), y = my - h * .05 + t * h * .25, spread = w * (.03 + t * .35), x = cx + (r() - .5) * spread, len = w * (.01 + r() * .04);
        g.globalAlpha = .35 + r() * .5; g.lineWidth = Math.max(1, h * (.002 + t * .004));
        g.beginPath(); g.moveTo(x - len / 2, y); g.lineTo(x + len / 2, y); g.stroke();
      }
      g.globalAlpha = 1;
    },

    columns(g, lw, h, w) {
      // the four turning columns, standing in dynamic balance on the near bank
      const cx = lw / 2 - w * .29, base = h * .89, ch = h * .5, rows = 24, rh = ch / rows, cw = w * .032;
      const r = rnd(41);
      g.fillStyle = C.ground; g.beginPath(); g.ellipse(cx, base + h * .02, w * .13, h * .04, 0, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 4; k++) {
        const x0 = cx + (k - 1.5) * cw * 1.7, lean = (k - 1.5) * .025;
        for (let i = 0; i < rows; i++) {
          const y = base - (i + 1) * rh, x = x0 + lean * (base - y), turn = i * .26 + k * .9;
          const a = Math.cos(turn), b = Math.sin(turn);
          const wf = cw * (Math.abs(a) * .8 + .35), ws = cw * Math.abs(b) * .55;   // the front face and the side face, as the box turns
          g.fillStyle = a > 0 ? C.rust : C.rustDark;
          g.fillRect(x - (wf + ws) / 2, y, wf, rh - 1);
          g.fillStyle = a > 0 ? C.rustDark : C.rust;
          g.fillRect(x - (wf + ws) / 2 + wf, y, ws, rh - 1);
          g.fillStyle = C.rustHi; g.fillRect(x - (wf + ws) / 2, y, wf + ws, Math.max(1, rh * .08));
          g.fillStyle = "rgba(255,214,170,.55)";   // light through the perforations
          for (let d = 0; d < 4; d++) { const px = x - (wf + ws) / 2 + r() * wf, py = y + r() * (rh - 3); g.beginPath(); g.arc(px, py, Math.max(.8, rh * (.06 + r() * .08)), 0, Math.PI * 2); g.fill(); }
        }
      }
    },

    trees(g, lw, h, w) {
      const r = rnd(51);
      const tree = (x, y, s) => {
        g.fillStyle = C.tree;
        g.beginPath(); g.moveTo(x - s * .05, h); g.lineTo(x - s * .03, y); g.lineTo(x + s * .03, y); g.lineTo(x + s * .06, h); g.fill();
        for (let i = 0; i < 26; i++) {
          const a = r() * Math.PI * 2, d = r() * s * .55, bx = x + Math.cos(a) * d * 1.3, by = y - s * .15 + Math.sin(a) * d * .7, br = s * (.12 + r() * .14);
          g.fillStyle = r() < .3 ? C.treeHi : C.tree; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
        }
      };
      tree(lw / 2 - w * .56, h * .5, h * .5);
      tree(lw / 2 - w * .36, h * .62, h * .3);
      tree(lw / 2 + w * .5, h * .46, h * .55);
      tree(lw / 2 + w * .3, h * .66, h * .24);
    },

    reeds(g, lw, h, w) {
      const r = rnd(61);
      for (let i = 0; i < 220; i++) {
        const x = r() * lw, y0 = h * (1.02), len = h * (.1 + r() * r() * .32), bend = (r() - .5) * len * .6;
        g.strokeStyle = r() < .35 ? C.reedHi : C.reed; g.lineWidth = Math.max(1.5, h * (.003 + r() * .006)); g.lineCap = "round";
        g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + bend * .2, y0 - len * .6, x + bend, y0 - len); g.stroke();
        if (r() < .12) { g.fillStyle = C.reedHi; g.beginPath(); g.ellipse(x + bend, y0 - len, h * .006, h * .028, bend / len, 0, Math.PI * 2); g.fill(); }
      }
      // a low bank in front
      g.fillStyle = C.reed; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= lw; x += 10) g.lineTo(x, h * (.95 - .025 * Math.sin(x / w * 7) - .015 * Math.sin(x / w * 23)));
      g.lineTo(lw, h); g.closePath(); g.fill();
    }
  };

  function build(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const layers = LAYERS.map(L => {
      const lw = w * (1 + 2 * L.depth) + 40, lh = h * (1 + 2 * L.depth * LIFT) + 20;
      const c = canvas(lw * dpr, lh * dpr), g = c.getContext("2d");
      g.scale(dpr, dpr);
      g.translate(0, (lh - h) / 2);
      const own = canvas(lw * dpr, lh * dpr), og = own.getContext("2d");   // drawn on its own, then laid with a shadow (cut paper)
      og.scale(dpr, dpr); og.translate(0, (lh - h) / 2);
      DRAW[L.name](og, lw, h, w);
      if (L.name === "sky") { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(own, 0, 0); }
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = "rgba(5,10,30,.45)"; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 5 * dpr; g.drawImage(own, 0, 0); }
      const layer = { c, lw, lh, depth: L.depth, img: null };
      if (L.src) { const im = new Image(); im.onload = () => { layer.img = im; }; im.src = L.src; }
      return layer;
    });
    return {
      draw(ctx, mx, my) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const sx = ctx.canvas.width / w, sy = ctx.canvas.height / h;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        for (const L of layers) {
          const dx = -mx * L.depth * w, dy = -my * L.depth * w * LIFT;
          const x = (w - L.lw) / 2 + dx, y = (h - L.lh) / 2 + dy;
          if (L.img) ctx.drawImage(L.img, x * sx, y * sy, L.lw * sx, L.lh * sy);
          else ctx.drawImage(L.c, x * sx, y * sy, L.lw * sx, L.lh * sy);
        }
        ctx.restore();
      }
    };
  }
  return { build, LAYERS };
})();
