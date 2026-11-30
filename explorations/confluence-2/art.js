/* =====================================================================
   explorations/confluence/art.js — the picture behind the sheet.
   Its layers are images in ./art/, listed in art/art.json (see the README
   there): back to front, each sliding sideways with the pointer by its
   depth — the share of the frame's width it travels from the centre to an
   edge — and up and down by LIFT of that. The nearer, the more: an
   aggressive parallax that makes the scraps seen through the holes swim
   against each other. Placeholders are there now; replace them with art.

   If art.json names a "diorama" (a glTF from Blender), diorama.js draws that
   instead, and these layers are only the fallback.

   TPArt.load(url) → Promise of the manifest (art.json, its paths resolved)
   TPArt.build(manifest, w, h, onChange) → { draw(ctx, mx, my) }   mx, my: pointer, −1 … 1
   ===================================================================== */
window.TPArt = (function () {
  "use strict";
  const LIFT = .18;   // up and down, as a share of the sideways slide's width-share, in frame heights (see the README)

  async function load(url) {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error("Couldn't read " + url);
    const m = await r.json(), base = new URL(url, location.href);
    const abs = s => s ? new URL(s, base).href : null;
    return {
      frame: m.frame || [2400, 1600],
      surface: abs(m.surface), pieces: abs(m.pieces),
      layers: (m.layers || []).map(L => ({ src: abs(L.src), depth: Number(L.depth) || 0 })),
      pattern: abs(m.pattern),
      diorama: m.diorama && m.diorama.src ? Object.assign({}, m.diorama, { src: abs(m.diorama.src) }) : null
    };
  }

  function build(manifest, w, h, onChange) {
    const layers = manifest.layers.map(L => {
      const layer = { depth: L.depth, img: null };
      const im = new Image();
      im.onload = () => { layer.img = im; onChange && onChange(); };
      im.onerror = () => console.warn("Confluence: couldn't load " + L.src);
      im.src = L.src;
      return layer;
    });
    return {
      draw(ctx, mx, my) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const k = ctx.canvas.width / w;   // canvas px per frame px
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        for (const L of layers) {
          if (!L.img) continue;
          // the layer's height covers the frame and its up-and-down slide; its width follows
          const dh = h * (1 + 2 * L.depth * LIFT), s = dh / L.img.naturalHeight, dw = L.img.naturalWidth * s;
          const x = (w - dw) / 2 - mx * L.depth * w, y = (h - dh) / 2 - my * L.depth * h * LIFT;
          ctx.drawImage(L.img, x * k, y * k, dw * k, dh * k);
        }
        ctx.restore();
      }
    };
  }
  return { load, build };
})();
