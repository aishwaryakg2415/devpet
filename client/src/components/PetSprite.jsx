import { useEffect, useState } from 'react';
import { LOOP_SECONDS, spriteCandidates } from '../sprites/spriteConfig.js';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Loads the first sprite sheet that exists, most specific first. Null if none do. */
async function loadFirst(candidates) {
  for (const candidate of candidates) {
    try {
      const img = await loadImage(candidate.src);
      const frameSize = img.naturalHeight;
      return { ...candidate, frameSize, frames: Math.max(1, Math.round(img.naturalWidth / frameSize)) };
    } catch {
      // Try the next, less specific sheet.
    }
  }
  return null;
}

/**
 * Plays a pet's sprite sheet with a CSS steps() animation.
 *
 * `form` (e.g. "night-owl") and `state` (e.g. "sleeping") pick optional
 * specific art, falling back to the stage's base sheet; `speed` scales
 * playback (0.5 = half speed). Shows a placeholder box when no artwork exists
 * for the species/stage.
 */
export default function PetSprite({ species, stage, state, form, size = 128, speed = 1, label }) {
  const [sheet, setSheet] = useState(undefined); // undefined = loading, null = missing

  useEffect(() => {
    let cancelled = false;
    setSheet(undefined);
    loadFirst(spriteCandidates(species, stage, state, form)).then((result) => {
      if (!cancelled) setSheet(result);
    });
    return () => {
      cancelled = true;
    };
  }, [species, stage, state, form]);

  const box = { width: size, height: size };
  const name = label ?? `${species} ${stage}`;

  if (!sheet) {
    return (
      <div
        style={box}
        className="pixel-border-flat flex flex-col items-center justify-center gap-2 bg-paper text-center"
        role="img"
        aria-label={name}
      >
        {sheet === null && (
          <>
            <span className="font-pixel text-base opacity-60" aria-hidden>
              ?
            </span>
            <span className="text-base opacity-70">no {stage} art yet</span>
          </>
        )}
      </div>
    );
  }

  const duration = (sheet.fps ? sheet.frames / sheet.fps : LOOP_SECONDS) / speed;

  return (
    <div
      role="img"
      aria-label={name}
      // Nearest-neighbour keeps pixels crisp when enlarging; shrinking looks better smoothed.
      className={`sprite ${size >= sheet.frameSize ? 'pixelated' : ''}`}
      style={{
        ...box,
        '--frames': sheet.frames,
        '--sprite-size': `${size}px`,
        backgroundImage: `url(${sheet.src})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${sheet.frames * size}px ${size}px`,
        animation: sheet.frames > 1 ? `sprite-play ${duration}s steps(${sheet.frames}) infinite` : undefined,
      }}
    />
  );
}
