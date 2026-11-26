# Pet sprite sheets

Put one PNG per species and stage here:

```
sprites/
  dog/  egg.png  baby.png  teen.png  adult.png
  cat/  egg.png  baby.png  teen.png  adult.png
  owl/  egg.png  baby.png  teen.png  adult.png
```

Format:

- One **horizontal strip** of square frames. The frame width equals the image height,
  e.g. 4 frames of 32×32 make a 128×32 PNG.
- Transparent background, drawn at native pixel size. The app scales it up with
  `image-rendering: pixelated`, so don't upscale it yourself.
- Any number of frames; the count is read from the image (width ÷ height). Plays at 4 fps;
  per-file speeds go in `src/sprites/spriteConfig.js` → `FPS_OVERRIDES`.
- Optional state art: `<stage>-<state>.png` (states: `happy`, `content`, `sad`, `hungry`,
  `starving`, `sleeping`), e.g. `dog/baby-sleeping.png`. Falls back to `<stage>.png`.
- Optional special-form art for adults: `<form>.png` (forms: `clean-coder`, `night-owl`,
  `debugger`), plus `<form>-<state>.png`. Falls back to `adult.png`.

Until a file exists, the UI shows a placeholder box for that species and stage.

## Current art

The sheets here are generated from the character sheet in `art/devpet-sheet.webp` by:

```bash
python tools/build_sprites.py
```

It cuts out each character (background, panel borders and decorations removed), fits it to a
160×160 frame and renders a 4-frame idle: breathing for pets, a wobble for eggs. All species share
the paw-print egg; cat and owl baby/teen drawings come from `art/generated/`.
The sheet's special forms become `dog/clean-coder.png`, `owl/night-owl.png` and `cat/debugger.png`.
Edit `CROPS` / `SPRITES` in the script when new art arrives, or simply overwrite these PNGs
with hand-made or SpriteCook animations in the same strip format.

## SpriteCook animations

Real animations made with [SpriteCook](https://spritecook.ai) live in `art/animated/<drawing>.png`
(e.g. `art/animated/cat.png`) and replace the procedural loop for **every** sheet that uses that
drawing when you run `python tools/build_sprites.py`. Their source uploads and output asset IDs
are recorded in `art/spritecook-assets.json`. The clean source cut-outs come from
`python tools/build_sprites.py --stills` (written to `art/stills/`).

| Drawing | Sheets | Source |
| --- | --- | --- |
| `dog_baby` | `dog/baby.png` | SpriteCook idle, 8 frames |
| `cat_baby` | `cat/baby.png` | SpriteCook idle, 8 frames |
| `cat_teen` | `cat/teen.png` | SpriteCook idle, 8 frames |
| `cat` | `cat/adult.png` | SpriteCook idle, 8 frames |
| `owl_baby` | `owl/baby.png` | SpriteCook idle, 8 frames |
| `owl` | `owl/adult.png` | SpriteCook idle, 8 frames |
| everything else | eggs, dog teen/adult, owl teen, special forms | procedural idle (4 frames) |

The cat and owl baby and teen drawings (`art/generated/`) were generated with SpriteCook in one
2×2 sheet, using the character sheet's cat, owl and dog baby/teen as style references, then cut
apart. They follow the dog's progression: babies wear a collar and bell, teens a red bandana.

Every sheet plays one loop per second whatever its frame count (`LOOP_SECONDS` in
`src/sprites/spriteConfig.js`); `FPS_OVERRIDES` can give a single sheet its own speed.
