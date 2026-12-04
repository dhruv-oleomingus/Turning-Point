# Emergence (Squish): how the code is put together

An interactive postcard about Delhi, built with three.js r128. It is plain HTML and JavaScript with no build step and runs as it is from this folder.

The site's homepage links here through `explorations/emergence/index.html`. The Explore link (as on Metamorphosis) goes back to `../../index.html#explore`.

## Folder

```
index.html          the page: the card, the Explore link (shown only inside the site), and the scripts in order
editor.html         the level editor (open it at editor.html; its link on the page is hidden)
sequence-editor.html the sequence editor: the jali, the arch and walk out, the crossing into level 2, the balloon ending
favicon.svg         the site's icon
assets/
  index.css         all the styling (the card, Back, hints, speech bubbles, the hidden settings panel)
  three.min.js      three.js r128, kept here so nothing loads from outside but the fonts
  core.js … main.js the piece itself, one file per part (see below)
data/               every picture and sound the piece uses (jpg, png, mp3)
```

Every picture and sound is loaded from `data/` by its file name, for example `"data/jali1.jpg"`. To swap one, replace the file and keep its name. The five biggest pictures also have a half-size copy ending in `-m` (`walk4-m.png`, `jali-pano-m.jpg`, `delhi-m.jpg`, `mapatlas-m.jpg`, `maps-m.jpg`) that phones load instead (`PHONE`, `LITE` in `core.js`): swap both when you swap one.

Each script is loaded with its own version (`core.js?v=…` in `index.html`), so a browser never keeps an old copy. If you change a script by hand, change its `?v=` too (anything new will do).

## The order things happen in

1. **The cell.** A torn cell of an old map of Delhi on black. Press and hold to split it; then each tap sets off a chain of splits and the cells grow until they fill the card. (`cell-sequence.js`)
2. **Grey.** The D chime plays and the card fades to grey. (`transitions.js` 2)
3. **Jali.** Presses 1–4 lay big torn pieces of carved stone jali until the card is all jali. Presses 5–7 move the camera right, each laying a column of two jali panels: 103x, your Layer_1 panel, then the thin white Layer_2 panel. (`jali-sequence.js`)
4. **The arch.** Press 8 sets the arch gateway down after the last column. (`transitions.js` 4)
5. **Out into the white.** A person steps out from behind the arch's jamb and walks right. The grass band rolls out to the right, the D chime plays, and the black turns white: the jali's holes and the doorway go white, the carving and the panels' edges stay. In the white of the card, "tap a person to split them" and then "four of them merge" come up. The camera follows the person until the arch is out of the frame. (`transitions.js` 4, 4b)
6. **Level 1, the grass path.** Now the camera is locked and people can be tapped. A tap splits a person in two, with a quick patch of reaction-diffusion ink where you tapped. Four people bonk heads and pop, and a building rises in its place in the level; once it is whole a person walks out of it. Some buildings pull the view back once they are up (set in the editor). Once all of its buildings are up, people stop meeting. (`environment-sequence.js`, `transitions.js` 4)
7. **Into level 2.** Green tiles like the grass band's stack up over the card until it is all tiled, then the tiled card shrinks into level 2's first green block. (`transitions.js` 4c)
8. **Level 2 (Postcard v2.3).** Smaller people; one on the main line along the foot of the green blocks, one on the top of the jali block (Humayun's tomb), each keeping to their own line. Four meeting on the main line raise the ruins without their domes, piece after piece; after that no one more comes on that line. Two meeting on the jali bring the person sitting on it with two balloons; those on the jali can split only twice in all. (`transitions.js` 4d)
9. **The end.** With the ruins and the sitting person both there, the domes come down on red balloons, slowly, one after another: the left dome, the right dome, then the jhumka on the tallest tower. Each balloon pops a moment after its dome lands, except the last: the camera zooms into it, bringing it to the middle of the card, and there it pops. The card goes black at once and the piece starts over, the map cell opening out from the middle. (`transitions.js` 4d)

## How the scripts work together

The scripts are plain classic scripts, not modules, and they share one scope: something defined at the top of one file can be used by the files after it. **The order in `index.html` matters:** `core.js`, `environment-sequence.js`, `cell-sequence.js`, `jali-sequence.js`, `transitions.js`, `shader.js`, `cell-bugs.js`, `ui.js`, `main.js`.

The piece is drawn in layers, inside the card:

- **The screen shader.** One full-screen GLSL shader draws the cells, the grey, the jali and the arch, until the levels begin. Each part keeps its own piece of GLSL (a `GLSL_*` string) and its own uniforms (`*_UNIFORMS`) in its own file; `shader.js` stitches them together in a fixed order. In the levels the shader is switched off and the card is white.
- **The level's own scenery**, drawn in the card's pixels: level 2's green blocks and jali (`drawLevelBackdrop`).
- **The 3D paper world.** A three.js scene with an orthographic camera: the grass, the ink, the people and level 1's buildings. Level 2's ruins, sitting person, domes and balloons are drawn in the card's pixels (`drawLevel2`), over the ink and under the people.
- **The people**, last of all, over everything (`renderPeopleOnTiles`). While someone is behind the arch, the arch's front (`archfront.png`: all of it but the doorway) is drawn over them.

## What each file does

| File | What it holds |
|---|---|
| `core.js` | **Shared by everything.** The settings `CFG` (most numbers worth tuning: people, ink, speech, buildings). Small helpers (`rnd`, `smooth`, `ease`). The renderer and scene. **The card** (`FR`, `frameTarget`, `updateFrame`), sized as Metamorphosis does: on a wide screen (821px and up, wider than tall) a 4:3 card as large as fits with 48px all round, Back 172px to its left; on a phone, or any narrow or upright window, a 2:3 upright card 7px in from the sides, with Back and the label in a row above it. Phones draw fewer pixels (1.5× at most) and load the `-m` pictures. The camera fit (`fitCamera`, `BOUNDS`). **Sound:** the glass knocks, the chimes, the D chime (`chimeFirst`), the crack, the paper flutter. |
| `environment-sequence.js` | **The paper world.** **People:** the walk cycle `walk4.png` played at an even pace (`WALK_SEQ`, `WALK_DUR`), with a head drawn on its own so it rolls as they walk (`HEAD_X`, `HEAD_Y`, `HEAD_D`): the brick disc `bdisc.png`, or for one person in four one of five other heads, each as likely (`disc-*.png`, `HEAD_OTHERS`, `OTHER_HEAD_CHANCE`, `RANDOM_HEADS`). A tap pops a person in two (`popPerson`, `divide`). People gathering meet and bonk heads (`clumps`, `startFusion`, `updateFusions`; how many it takes: `FUSE_N`, `fuseN`). **Ink:** the reaction-diffusion pattern inked into the paper (`inkAt`; in the levels where you tapped, quickly: `fast`). **Buildings:** the collage buildings that rise from a meeting (`riseFromFusion`, `growWhole`, `walkOutOf`), from `BUILDINGS` (the arch building, `bld2-*.png`). **The levels:** `LEVEL_SLOTS` (each level's buildings, from the editor), `LEVELS` (what each level is), `L2` (level 2's pieces). Also speech, and touch for the 3D world. |
| `cell-sequence.js` | **The cells.** The torn map cell on black, splitting, and the cells growing to fill the card. Holds the cell state (`micro`), the cells' GLSL, `updateMicro` (which also runs the jali and the transitions each frame) and the pointer handling. |
| `jali-sequence.js` | **The jali.** Presses 1–4: the torn pieces. Presses 5–7: the panel columns (`PANEL_X0`, `PANEL_W`, `jaliPanelsEnd`). `JALI_PRESSES = 7`. |
| `transitions.js` | **The joins, and the levels**, in numbered sections: 1 start → cells; 2 cells → jali (the grey); 3 cells → environment (switched off); 4 jali → environment (the arch, `ENV_PRESSES = 8`, the grass, the white, the words in the card: `CARD_HINTS`); 4b the people at the arch and their ground (`framePeopleAtArch`, `PERSON_H`, `GROUND_Y`); 4c level → level (`levelDone`, `startFlood`, `drawFlood`, `nextLevel`), the view pulling back (`zoomOut`, `ZOOM_STEP`, `cardXY`) and the lines people keep to (`pathZ`, `xRange`, `micro.ledgeW`); 4d level 2 (`level2Merge`, `updateLevel2`, `drawLevel2`, `splatToStart`). |
| `shader.js` | Puts the screen shader together: the shared declarations (`GLSL_DECLARATIONS`), then each part's GLSL in order. Makes `microMat` and the full-screen quad. |
| `cell-bugs.js` | Creatures curled inside the cells, an older look, switched off (`CELL_BUGS = false`). |
| `ui.js` | The settings panel (hidden on the site), the hint line under the card, and the letter-by-letter way words appear (`dissolveIn`). |
| `main.js` | Start over (`reset`), the frame loop and the start. |

## The levels

**Level 1** is the grass path with the arch building. Its buildings come from `LEVEL_SLOTS[0]`: each one's place (`x` across the level's first view, `y` its foot, down it), size (`s`) and whether the view pulls back once it is up (`zoom`). They go up in that order, one for each four people who meet.

**Level 2** is Postcard v2.3. It zooms out so people are smaller (`zoom`) and has two lines to walk on (`ledges`, `u` across and `v` down, as fractions of the card): the main line along the foot of the green blocks, nearer so its people are bigger (`size`), and the top of the jali. The green blocks and the jali (`blocks`, from `green.jpg` and `l2-jali.jpg`) stand behind them. Its pieces are the `l2-*.png` files, placed where they are in the postcard (its own pixels, 2100 × 1500; the card shows its middle 2000 across): the ruins without their domes (`L2.bld`), the domes (`L2.domes`), the small balloon (`L2.balloon`) and the sitting person with two balloons and the orange ball (`L2.sit`). `LEVEL_SLOTS[1]` can move the ruins and the sitting person, and make the view pull back once each is there. Timings: `L2_RISE`, `L2_EVERY` (the ruins rising), `L2_FALL`, `L2_STAGGER` (the domes), `L2_POP_AFTER`, `L2_ZOOM` (the end).

## The level editor

`editor.html` places each level's buildings (the Level 1 and Level 2 tabs). Drag a building, or set its `x` and `y`; on level 1 also its size and how many there are. "Zoom out" makes the view pull back a step once that building is up. The editor shows each level as it ends up, pulled back by every zoom, with its first view outlined. "Play level 2 only" opens the piece straight into level 2 (see below).

**Phone:** the "Phone" view (or `editor.html#phone`) shows the phone's upright 2:3 card and edits the phone's own layout: each level's buildings, and how far back its view starts on a phone ("the view starts at": 1 as it is, 0.5 half the size). The piece uses it whenever the card is the phone's (`phoneFrame`, `LEVEL_SLOTS_PHONE`, `LEVEL_VIEW_PHONE`, `startZoom`). Level 2's postcard keeps its 4:3 shape on a phone, centred in the card.

It saves to this browser (`localStorage`: `squish-levels-v2`, and the phone's under `squish-levels-phone-v1`) and the piece reads it on its next start. "Copy as code" gives both levels to paste over `LEVEL_SLOTS` (in the Phone view, `LEVEL_SLOTS_PHONE` and `LEVEL_VIEW_PHONE`) in `assets/environment-sequence.js`, so they become the levels for everyone.

## The sequence editor

`sequence-editor.html` sets the transitions, each for the wide card and the phone's: **Jali** (the camera's zoom and how it pans, each torn piece's place and size, where the panel columns start and how wide they are), **Arch & walk out** (where the arch goes, the person's height, the doorway, the grass, the delay before the white, how far the camera leads the person, where and when the words come up), **Tiles into level 2** (when the tiles start, how long they take to cover the card, hold and shrink, their size) and **Balloon ending** (the ruins rising, the domes falling and their stagger, how high they start, the pops, the zoom into the last balloon and the reveal).

Pick Wide or Phone and a sequence, then where to start from ("press 4", "the arch", "the tiles"...). The piece runs beside the settings at that card's size, started at that point. Change a setting and it starts that point again with it. The settings save in this browser (`localStorage`: `squish-tune-v1`) and the piece uses them; "copy as code" gives `const TUNE_DEF = { wide: {...}, phone: {...} };` to paste over `TUNE_DEF` in `assets/core.js`, so they become the piece's for everyone. "Defaults" puts this card's sequence back.

The settings themselves are `TUNE_BASE` (every default) and `TUNE_META` (each slider: its sequence, name, range) in `core.js`; the piece reads them as `TUNE` when it starts (`TUNE.jaliZoom`, `TUNE.archAt` and so on, in `jali-sequence.js` and `transitions.js`). To add one, give it a default in `TUNE_BASE`, a line in `TUNE_META`, and use `TUNE.name` where the number was.

**Jumping to a point:** `index.html#at=jali1` … `jali7`, `#at=arch`, `#at=tiles` (the crossing into level 2), `#at=level2`, `#at=end` opens the piece straight at that point (`jumpTo` in `transitions.js`). The sequence editor uses these; they also work on their own.

## Switched off (the code is kept)

- **Creatures** (`CREATURES = false`): the folded paper birds, walkers and small creatures that splits used to free, their shadows, and people stepping out where one died.
- **Cracking** (`CRACKING = false`): tapping a building to tear it open and let a creature out.
- **The cell bugs** (`CELL_BUGS = false`).
- **The buttons** (sound, settings, start over, and the "level" link to the editor): hidden by one line in `assets/index.css` (`#snd, #cfgBtn, #again, #lvl { display: none }`). Take an id out of it to show that one again; the editor still opens at `editor.html`.

## Where to change things

- **Most numbers:** `CFG` at the top of `core.js`. Walking speed is `CFG.people.stroll`.
- **Card size:** `frameTarget` in `core.js`.
- **Random heads:** `RANDOM_HEADS` (true: one person in four gets one of the other heads; false: everyone has the brick disc) and `OTHER_HEAD_CHANCE` (0.25) in `environment-sequence.js`.
- **Play only level 2:** `START_LEVEL = 2` in `transitions.js`: the piece starts straight in level 2, and start over and the end go back there. Or open `index.html#level2` (the editor's "play level 2 only") to do the same without changing the code.
- **Meeting:** `FUSE_N` (how many meet, 4), `fuseN` (level 2's jali: 2), `FUSE_HOLD` (how long they touch before they bonk) in `environment-sequence.js`.
- **The transitions' numbers** (jali, arch, tiles, ending): `TUNE_DEF` in `core.js`, or the sequence editor.
- **Jali:** `JALI_PRESSES` and the pieces in `GLSL_JALI`, in `jali-sequence.js`.
- **The arch and the walk out:** `ENV_PRESSES`, `GROUND_Y`, `CARD_HINTS` in `transitions.js`.
- **The levels:** `LEVEL_SLOTS`, `LEVELS`, `L2` in `environment-sequence.js` (or the editor); the view pulling back, `ZOOM_STEP` in `transitions.js`.
- **Buildings:** `BUILDINGS` (the arch building's pieces), `BLD_S` (scale), `BLD_RISE_T` (how fast a piece rises) in `environment-sequence.js`.
- **Ink:** `CFG.ink` in `core.js`; the quick ink in the levels in `updateInk`.
- **Sound:** `KNOCK_FILES`, `FLUTTER_LEN`, `FLUTTER_VOL` in `core.js`.
