# Turning Point — how the site works

The companion website to *Turning Point*, Anant National University's installation for the India Art Biennale 2026 (4 December 2026 – 21 March 2027): four spiralling Cor-ten steel columns perforated with reaction–diffusion patterns.

Live at **turningpoint.anu.edu.in** · repository **dhruv-oleomingus/Turning-Point**.

This guide describes the site as it stands now.

---

## 1. How it is built

- **A plain static site.** It is HTML, CSS and JavaScript with no build step. It runs from any web server: the university's, GitHub Pages, or VS Code's Live Server (`127.0.0.1:5500`) while you work.
- **Some things need a web server.** The pattern textures, the 3D files and the editors' "Save to site" don't work when a page is opened straight from disk (`file://`).
- **Cache-busting.** Scripts and stylesheets are loaded with a version tag, e.g. `js/main.js?v=20261130b`. Change the tag after editing a file by hand, so browsers fetch the new copy.
- **Fonts.** Noto Serif (titles, bold or bold italic) and Roboto (text), from Google Fonts.

```
index.html             the site (one page: opening text → main page → sections)
css/style.css          the styling
css/layout.css         the layout, written by the layout editor
js/content.js          all words and media, written by the content editor
js/main.js             the opening, the pattern, the sections, the menu
js/rd.js               the reaction–diffusion engine (WebGL 2), shared by everything
js/tiles.js            how a pattern area is cut into squares (shared with the layout editor)
js/postcard.js         the back of the postcards (written by the layout editor)
admin/index.html       the content editor
admin/layout.html      the layout editor   (admin/layout.json: its saved layout)
admin/patterns.html    the pattern maker (not linked from the site)
assets/img/            textures, logos, images
explorations/          the five interactive pieces, and what they share
tools/                 small helper scripts
```

---

## 2. The site, in order

### The opening page

The first thing a visitor sees, before anything else:
- a first line, the opening text and an **Enter** button;
- below the button, the **Anant National University** logo and the **India Biennale '26** logo, side by side. On phones they are 30% larger.

Pressing Enter dissolves the text, logos included, along a reaction–diffusion mask, and the main page grows underneath.

It appears **once per browser tab**. It is skipped on deep links such as `#explore`. To see it again, open `index.html?opening`.

Its words are edited in the content editor ("Opening text"), and its layout in the layout editor ("Opening page" tab).

### The main page

- **The pattern.** A grid of square modules on the left holds the main reaction–diffusion pattern. It grows in a spiral on arrival and is drawn through the **blue steel** texture (`assets/img/texture-blue.jpg`).
- **Blocks.** The squares are grouped into blocks: singles, pairs, bars, L-shapes and 2×2s. Some blocks are steel, some ink outlines, each at its own scale. A share of the small squares is left empty, bitten in from the edges.
- **Moving it.** The pattern follows the mouse slightly. A click in it ripples a new pattern outwards from that point.
- **The right-hand column** holds the links, the title **Turning Point**, and the menu: **Explore · Structure · Events · Credits**. There are no full stops after the title, the section titles or the Back buttons.
- **The strip.** A narrow pattern strip runs down the right edge. Extra pattern areas can be placed anywhere in the layout editor.
- **Small effects.** A faint pattern grows under a resting cursor. On desktop, hovering a menu word fills it with the blue steel, cut by white channels.
- **Phones.** One column: the title, the intro, the pattern, then the menu at the bottom.

Opening a section slides the pattern rows away, row by row, and the strip turns to outlines.

### The sections

| Section | What it holds |
|---|---|
| **Explore** | Five exploration cards in a sideways-scrolling row, in this order: 01 Perforation, 02 Emergence, 03 Metamorphosis, 04 Confluence, 05 Flux. Each opens its own page. |
| **Structure** | Structure & Process: a large image carousel with a text column. Visualisations; then **Assembly** — photographs and two short silent clips of the columns going up on site (`assets/img/assembly/`, `assets/video/assembly-*.mp4`); then the pattern study, the growth video, and fabrication photographs. |
| **Events** | Walk-throughs, performances and readings. An event can list its artists, whose bios open on hover (on a tap, on phones), and carry a sign-up form that saves names, emails and phone numbers to a Google Sheet: `js/events.js`, set up as in `tools/signup-sheet/README.md`. Until its URL is set, the form's place says “Sign-up opens soon.” |
| **Credits** | The team, grouped by role; links (Instagram, Anant University, India Art Biennale); and the two logos. The logos can be placed anywhere on the page in the layout editor. |

Text items, images, carousels, videos, embeds, events, credits, links and logos can be added to any section in the content editor.

### URL options

- `?theme=mono` shows the black-and-white version.
- `?grid` shows the layout grid.
- `?density=…` changes the pattern density.
- `?opening` shows the opening page again.

---

## 3. Editing

### The content editor — `admin/index.html`

This edits every word and piece of media, and writes `js/content.js`. It covers:
- the opening text and its button label;
- the intro text;
- the social links;
- each section's heading and lede;
- each section's items, of these kinds: Text, Image, Carousel, Video, Embed, Exploration card, Event, Credits, Links, **Logos**. A Logos item holds an image, alt text and a link for each logo.

### The layout editor — `admin/layout.html`

This places everything on the grid of square modules. It has tabs for:
- **Opening page**
- **Home**
- **Section (Credits)**
- **Structure & Process**
- **Explore (cards)**
- **Postcard**

What you can do in it:
- **Move and resize parts.** Drag them on the canvas, or type their column and row. A box turns red when its text overflows.
- **Pattern areas.** Each has its own settings: steel, outline or a mix; the share of outline blocks; empty squares (at the edges or scattered); the block shapes; the scale; and whether the arrangement is new on each visit or fixed.
- **Logos.** On the home page a logo keeps the pattern clear around it, and the **Clear space** setting controls how much. On the opening page and Credits, logos keep their own proportions.
- **Shared text.** The words in the Opening page, Home and section headings are shared with the content editor and saved to `js/content.js`.
- **Live page reference.** "Reference underneath → Live page" shows the real site under the layout. On the Opening page tab it shows the opening text.
- **Postcard tab.** This designs the back of the postcards: title, lines, stamp, logo, and a quote picked at random (or fixed) from a collection.

**Save to site** writes `css/layout.css`, `admin/layout.json`, `js/postcard.js` and any changed text in `js/content.js` straight into the site folder.
- It needs Chrome or Edge. Other browsers download the files instead.
- The first save asks for the site folder. Choose the one the editor is served from; the editor refuses any other copy of the site.
- **Shift-click** Save to choose the folder again.

### The pattern maker — `admin/patterns.html`

This is not linked from the site. It shows the main page's grid and blue pattern on their own, for print and promotional images.
- **Grid:** columns and rows, block shapes, steel/outline mix, empty squares, scale, gap, and optional grid lines.
- **Pattern:** fineness, lines ↔ dots, alignment, and a new pattern.
- **Colour:** blue steel, corten, black and white, or your own image, on a white or transparent background.
- **Export PNG:** at any width. It shows the size in cm at 300 dpi; the largest is about 16,000 px.
- **Export block:** click a block to export it alone.
- **Settings are kept in the address**, so a bookmark brings a composition back.

---

## 4. The explorations

### What every piece shares (`explorations/shared/`)

- **The frame.** The piece sits in a frame the shape of a postcard: 3:2, or 2:3 when the window is upright. Around it is a grey surround (grey 136).
- **On the left:** **Back** (returns to Explore) and **Postcard**.
- **At the top right:** **About**, which opens the piece's text in a panel on the right.

**Postcard** turns the current view into a two-page PDF postcard, 6 × 4 inches, always landscape. The front is the piece; the back is the design from the layout editor.
- On phones and Safari, a **Share or email** sheet offers the system share menu.
- **Download** and **Email** are always available.

`explorations/_template/` is a starting point for a new piece.

### 01 Perforation

A plate of square modules grouped into blocks, each with its own density.
- **The patterns.** Densities are Open (10% of blocks, scale 0.6), Medium (40%, scale 0.75) and Dense (the rest, scale 1). Each block is cut from two textures that cut into each other, bamboo and coral, each shuffled into a patchwork. In half the blocks the two are swapped. Outline blocks stay white.
- **Growing.** Tap to start a pattern and drag from it to stretch it. Pulling it across a square's edge makes that square join the block you came from.
- **Play.** A line crosses the plate and every cut shape sounds once.
  - The sounds are drums, made in the browser (no recordings). Rows play in pairs, from the top: hi-hat, snare, tom, kick, and round again.
  - The higher a shape sits in its pair, the more open the hi-hat, the higher the tom and the kick; the snare goes from a clap (top) through a snare to a rimshot (bottom).
  - Outline blocks are silent.
- **Postcard.** The plate, re-rendered at print size.

### 02 Emergence

The sketch from the separate *emergence 2* project, included whole: three.js, its own scripts in `assets/`, pictures and sounds in `data/`, a level editor at `editor.html`, and its own `README.md`. It is a 4:3 card with its own Back.

The sequence:
1. A torn map cell is held and split until the cells fill the card.
2. Jali panels are laid down.
3. An arch gateway appears.
4. A person walks out into a grass level, where tapping splits people and four meeting raise a building.
5. A second level (Humayun's tomb, ruins, balloons) ends with domes floating down on balloons. Then it starts again.

**About** opens the Emergence text on the right. If the sketch is updated in its own folder and copied over again, keep the About block in `index.html`.

### 03 Metamorphosis

Scrolling turns a column like a screw. After two turns it locks, and the pattern grows off its arms until it fills the screen. The view then pulls back to find the same pattern on a coral, a fish and a termite mound, and returns to the column.
- **The look.** It is styled like a risograph: a near-white background, and the text inside is serif italic in misregistered pink and blue layers.
- **Textures.** The transition textures use the same pink and blue palette. The columns wear their own image textures.

### 04 Confluence

A sheet cut with a reaction–diffusion pattern. Peel its strands away and a 3D diorama of Delhi shows through the holes.

- **The pattern is fixed.** It is drawn from `art/pattern.svg`: every filled shape in it is one strand, as long as it is drawn there, and it is the same on every visit. On upright frames it is turned a quarter.
- **Peeling.**
  - A strand is taken only near its **top** and peeled **downwards**. Tapping anywhere else on it makes its top fold down briefly, showing where to start.
  - The peel is slow and sticky: it creeps after the pointer.
  - Once enough of the strand is lifted, it comes away and **falls** out of the frame, curl and all.
  - Let go too early and it lies back down.
  - Its underside is chrome.
- **The picture behind.** A diorama of extruded, collaged photographs made in Blender (`art/diorama.glb`), seen from the view saved with it (through the arch). Moving the mouse swings the camera around it, so pieces at different depths slide past each other in the holes.
- **Scrolling** goes closer to the whole composition, sheet and diorama together, towards the pointer, up to 4×. Both stay sharp, and peeling works at any zoom.
- **Start again** makes the sheet whole.

**Everything it shows lives in `art/`**, listed in `art/art.json`:
- **`surface`** is the sheet the pattern is cut into; **`pieces`** is what the strands show. Leave `pieces` out to cut them from the surface itself.
- **`pattern`** is the SVG of strands. Delete this line to grow a new pattern on each visit instead.
- **`diorama`** is the `.glb` file plus how the camera moves: `swing` and `tilt` (degrees), `zoom`, `view`, `pivot`, `background`.
- **`layers`** are flat parallax image layers, used only if the diorama can't load.

`art/README.md` gives the sizes and the Blender export settings: glTF Binary, Cameras on, WebP images, no animation.

**Peel settings** are at the top of `peel.js`: `STICK`, `SLIP`, `SETTLE`, `FALL`, `KEEP`, `KEEP_CELLS`, `GRAB`, `MIN_DOWN`, `NUDGE`. The zoom limit is `MAX_ZOOM` in `index.html`.

---

### 05 Flux

A 3D model of the four columns (three.js), on a dark grey sky and a slightly darker ground.
- **Textures.** Each column is textured from its own atlas in `assets/tex/atlas/`, so a whole side of a column can be painted at once. `tools/make_atlas.py` makes the atlases and their guides.
- **Flipping.** A tap or click (or the space bar) turns the structure upside down.
  - **Upside down:** the columns come apart, quickly and scattered, and float. A passage on Babur's exile appears.
  - **Upright again:** the rows reassemble and snap into place, and an arrow invites you to scroll down to a passage on Humayun's return.
- **Postcard.** Always rendered 3:2.

## 5. Working on the site

1. Edit with the content editor and the layout editor (Save to site), or by hand.
2. Check it locally through Live Server.
3. Commit and push. The live site updates from the repository.
