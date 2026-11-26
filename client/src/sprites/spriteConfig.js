/**
 * Where pet sprite sheets live and how fast they play.
 *
 * Artwork goes in client/public/sprites/<species>/:
 *   <stage>.png           base idle loop, e.g. dog/baby.png (required)
 *   <stage>-<state>.png   optional art for one state, e.g. dog/baby-sleeping.png
 *   <form>.png            optional art for a special adult form, e.g. dog/clean-coder.png
 *   <form>-<state>.png    optional form art for one state
 *
 * Each file is ONE horizontal strip of square frames (frame width = image
 * height); the frame count is read from the image size. Missing files fall
 * back to the base sheet, then to a placeholder box.
 */
export const SPRITE_ROOT = '/sprites';

// Every sheet plays one loop per second whatever its frame count: 4-frame procedural
// loops at 4 fps, 8-frame SpriteCook loops at 8 fps.
export const LOOP_SECONDS = 1;

/** Per-file fps for a sheet that needs its own speed, keyed by path without extension. */
export const FPS_OVERRIDES = {};

/** URLs to try for a sprite, most specific first: form art, then stage art; state variants first. */
export function spriteCandidates(species, stage, state, form) {
  const bases = [form && `${species}/${form}`, `${species}/${stage}`].filter(Boolean);
  const keys = bases.flatMap((base) => (state ? [`${base}-${state}`, base] : [base]));
  return keys.map((key) => ({ key, src: `${SPRITE_ROOT}/${key}.png`, fps: FPS_OVERRIDES[key] ?? null }));
}
