import { forwardRef } from 'react';
import { formInfo } from '../utils/forms.js';
import { speciesInfo } from '../utils/species.js';
import PetSprite from './PetSprite.jsx';

export const CARD_WIDTH = 1000;
export const CARD_HEIGHT = 1500;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SEGMENTS = 10;
const BAR_COLORS = { rose: 'bg-rose', sky: 'bg-sky', moss: 'bg-moss' };

function CardStat({ label, value, color }) {
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  const filled = Math.ceil(pct / (100 / SEGMENTS));
  return (
    <div>
      <div className="mb-3 flex justify-between font-pixel text-[22px] uppercase">
        <span>{label}</span>
        <span>{pct}</span>
      </div>
      <div className="flex gap-2 bg-ink p-2" style={{ boxShadow: '0 0 0 6px #2b2a3a' }}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={`h-9 flex-1 ${i < filled ? BAR_COLORS[color] : 'bg-[#46445a]'}`} />
        ))}
      </div>
    </div>
  );
}

function CardFigure({ value, label }) {
  return (
    <div className="flex flex-col items-center gap-3 bg-panel px-2 py-6" style={{ boxShadow: '0 0 0 6px #2b2a3a' }}>
      <span className="font-pixel text-[40px] leading-none">{value}</span>
      <span className="text-[30px] leading-none">{label}</span>
    </div>
  );
}

/**
 * The shareable "My pet" card, laid out at its real 1000×1500 export size.
 * Everything is fixed pixels so the PNG looks identical on every device; the
 * share page scales the preview down with a CSS transform on a wrapper.
 */
const PetCard = forwardRef(function PetCard({ pet, user, now = new Date() }, ref) {
  const species = speciesInfo(pet.species);
  const form = formInfo(pet.form);
  const daysAlive = Math.max(1, Math.ceil((now - new Date(pet.createdAt)) / MS_PER_DAY));
  const owner = user.githubUsername ? `@${user.githubUsername}` : null;

  return (
    <div
      ref={ref}
      className="relative flex flex-col gap-10 overflow-hidden bg-paper p-16 font-body text-ink"
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        // Thick stepped frame (corners left empty) plus faint scanlines, drawn inside the card.
        boxShadow: 'inset 0 16px #2b2a3a, inset 0 -16px #2b2a3a, inset 16px 0 #2b2a3a, inset -16px 0 #2b2a3a',
        backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 4px, rgb(43 42 58 / 0.05) 4px 6px)',
      }}
    >
      <header className="flex items-end justify-between">
        <p className="font-pixel text-[56px] leading-none">
          DEV<span className="text-moss-dark">PET</span>
        </p>
        <p className="font-pixel text-[20px] uppercase leading-none">My pet</p>
      </header>

      <section
        className={`flex flex-col items-center gap-6 py-10 ${species.bg}`}
        style={{ boxShadow: '0 0 0 8px #2b2a3a, 14px 14px 0 8px #b9b39a' }}
      >
        {/* A still frame: the export shouldn't depend on where the idle loop happens to be. */}
        <div className="[&_.sprite]:![animation:none]">
          <PetSprite species={pet.species} stage={pet.stage} form={pet.form} size={420} label={pet.name} />
        </div>
        <h1 className="max-w-full truncate px-8 font-pixel text-[64px] leading-tight">{pet.name}</h1>
        <p className="font-pixel text-[24px] uppercase">
          {species.label} · {pet.stage}
          {form && <span className="text-moss-dark"> · {form.label}</span>}
        </p>
      </section>

      <section className="space-y-8">
        <CardStat label="Hunger" value={pet.hunger} color="rose" />
        <CardStat label="Mood" value={pet.mood} color="sky" />
        <CardStat label="Health" value={pet.health} color="moss" />
      </section>

      <section className="grid grid-cols-4 gap-8">
        <CardFigure value={user.currentStreak} label="day streak" />
        <CardFigure value={user.longestStreak} label="best" />
        <CardFigure value={pet.xp} label="XP" />
        <CardFigure value={daysAlive} label={daysAlive === 1 ? 'day old' : 'days old'} />
      </section>

      <footer className="mt-auto flex items-end justify-between text-[30px]">
        <span>{owner ? `Raised by ${owner}` : 'Fed with code, every day'}</span>
        <span className="font-pixel text-[18px] uppercase">Keep coding · Keep it alive</span>
      </footer>
    </div>
  );
});

export default PetCard;
