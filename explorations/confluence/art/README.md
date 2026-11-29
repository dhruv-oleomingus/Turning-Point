# Confluence — the art

Everything Confluence shows is in this folder, listed in `art.json`. The files here now
are placeholders (Delhi at dusk, cut paper; paper and blue steel). Replace them with your
own — same names, or new names written into `art.json` — and reload the page.

The frame is 3 : 2 (2 : 3 on phones). Paint for **2400 × 1600**; anything else is scaled.

## The sheet: `surface` and `pieces`

- **`surface`** — the art the pattern is cut into: the whole sheet, covering the frame.
  A JPG or PNG, 2400 × 1600 (it is scaled to cover the frame, centred, like
  `background-size: cover`).
- **`pieces`** — what the cut shapes show, mapped the same way. Leave it out
  (delete the line, or set it to `null`) and the shapes are cut from the surface itself:
  one picture, with the pattern cut into it — the shapes show as cut lines and a slight
  lift until they are peeled away.

The underside of a peeled shape is always chrome.

## The picture behind: `layers`

Listed back to front. Each layer is a PNG, transparent round its shapes (the back one can
be a JPG). It slides sideways as the pointer moves, by its **`depth`**: the share of the
frame's width it travels from the centre to either side — 0.02 hardly moves, 0.58 moves
more than half the frame. It also slides up and down by 0.18 of that.

So each layer must be wider (and a little taller) than the frame, or its edges show:

    width  = 2400 × (1 + 2 × depth)
    height = 1600 × (1 + 2 × depth × 0.18)

| depth | width × height |
|------:|---------------|
| 0.02  | 2496 × 1612   |
| 0.07  | 2736 × 1641   |
| 0.13  | 3024 × 1675   |
| 0.2   | 3360 × 1716   |
| 0.3   | 3840 × 1773   |
| 0.42  | 4416 × 1842   |
| 0.58  | 5184 × 1934   |

Paint the frame's view in the middle of each layer; what is beyond it is seen as the layer
slides. Each layer is scaled so its height fits that formula, so a layer painted at another
size (same proportions) works too. Any number of layers.

Layers can't drop their own shadows here — paint them in (the placeholders have a soft
shadow under each layer).

`../tools/make-placeholder-art.html` remakes the placeholder layers.
