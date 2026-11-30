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

## The pattern: `pattern`

The shapes you peel are drawn from **`pattern.svg`**: every filled shape in it is one piece,
as long and as wide as it is drawn. Edit it in Illustrator (or swap in another SVG) to
change the tendrils — join two to make a longer one, cut one to make two. It covers the
frame like the surface does (centred, cropped to 3 : 2), and is turned a quarter on an
upright phone frame. Any fill colour works; only the filled area counts.

Delete the `pattern` line to have a new pattern grown on each visit instead.

## The picture behind, in 3D: `diorama`

If `art.json` names a `diorama`, it is drawn instead of the flat layers (they stay as the
fallback, if it can't load). It is a glTF file exported from Blender — images cut out and
extruded, collaged in 3D — seen through the camera saved with it.

- **`src`** — the `.glb` file.
- **`view`** — `"fill"`: the camera turns to the middle of the diorama and closes in until
  the diorama fills the frame; `"camera"`: exactly as the Blender camera frames it.
- **`zoom`** — closer (more than 1) or further (less than 1) than that.
- **`swing`** — how far the camera swings round the middle of the diorama, either way, as
  the pointer crosses the frame (degrees). It keeps looking at the middle, so near pieces
  sweep one way and far ones the other.
- **`tilt`** — the same, up and down.
- **`pivot`** — how deep the point it keeps looking at sits, as a share of the distance to
  the middle of the diorama (1 = the middle; less brings the still point nearer).
- **`background`** — the colour behind the diorama, where nothing is.

To export from Blender: **File → Export → glTF 2.0**, Format **glTF Binary (.glb)**;
under Include tick **Cameras** (and Visible Objects); under Data → Material → Images
choose **WebP** (small files); untick Animation. The view the page starts from is the
camera's: put it where the view should rest (or export a camera made from the viewport). Save it here as `diorama.glb`.

Images are drawn as they are, unlit; transparent parts of an image are cut away.
Delete the `diorama` entry to go back to the flat layers.

## The picture behind, flat: `layers`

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

## Confluence 2: the cube (`cube`)

Confluence 2 is a copy of Confluence in which the pattern covers a cube in the middle of an
empty page; the diorama stands inside it, seen through the holes you peel. It uses the same
`surface`, `pieces`, `pattern` and `diorama` as above, and these settings under `cube`:

- **`size`** — width, height and depth (in proportion; only their ratio matters).
- **`yaw`**, **`pitch`** — how the cube is turned at rest (degrees).
- **`swing`**, **`tilt`** — how far the pointer turns it either way (degrees).
- **`fill`** — how much of the frame's height the cube takes.
- **`zoom`** — the diorama inside: larger (more than 1) or smaller than fitting the front face.
- **`background`** — the page round the cube; **`inside`** — the colour of its inner walls.

Each face shows its own part of `pattern.svg`, a little closer than the full sheet.
To take Confluence 2 off the site, tick **Hidden** on its card in the content editor
(or set `"off": true` on it in `js/content.js`); the page stays at its address.
