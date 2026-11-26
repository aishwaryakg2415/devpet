import { Link } from 'react-router-dom';
import { formInfo } from '../utils/forms.js';
import { speciesInfo } from '../utils/species.js';
import PetSprite from './PetSprite.jsx';

const SEGMENTS = 10;

/** Chunky bar showing progress from the current stage's XP to the next stage's. */
function XpProgress({ xp, nextStage, stageFloor }) {
  if (!nextStage) return <p className="font-pixel text-[10px] uppercase text-moss-dark">{xp} XP · fully grown</p>;

  const share = Math.min(1, Math.max(0, (xp - stageFloor) / (nextStage.xp - stageFloor)));
  const filled = Math.floor(share * SEGMENTS);
  return (
    <div className="w-full max-w-xs">
      <div className="mb-1 flex justify-between font-pixel text-[8px] uppercase">
        <span>{xp} XP</span>
        <span>
          {nextStage.stage} at {nextStage.xp}
        </span>
      </div>
      <div
        className="pixel-border-flat flex gap-1 bg-ink p-1"
        role="progressbar"
        aria-label={`XP towards ${nextStage.stage}`}
        aria-valuemin={stageFloor}
        aria-valuemax={nextStage.xp}
        aria-valuenow={xp}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={`h-2 flex-1 ${i < filled ? 'bg-butter' : 'bg-[#46445a]'}`} />
        ))}
      </div>
    </div>
  );
}

/** The pet itself: animated sprite with condition effects, speech bubble, name plate and growth. */
export default function PetStage({ pet, mood }) {
  const info = speciesInfo(pet.species);
  const form = formInfo(pet.form);
  const isEgg = pet.stage === 'egg';

  return (
    <section className={`card flex flex-col items-center gap-4 text-center ${info.bg}`} aria-label={`${pet.name}'s status`}>
      <div className="flex w-full flex-wrap justify-between gap-2">
        <span className={`pixel-border-flat px-2 py-1 font-pixel text-[10px] uppercase ${mood.badge}`}>
          {mood.label}
        </span>
        {form && (
          <span className={`pixel-border-flat px-2 py-1 font-pixel text-[10px] uppercase ${form.badge}`} title={form.blurb}>
            {form.label}
          </span>
        )}
      </div>

      {isEgg ? (
        <p className="min-h-[3rem] text-xl italic">{mood.egg}</p>
      ) : (
        <p className="pixel-border-flat relative min-h-[3rem] bg-panel px-3 py-2 text-xl leading-tight" role="status">
          {mood.says}
          {/* Bubble tail, stepped like the borders. */}
          <span className="absolute -bottom-3 left-1/2 h-2 w-4 -translate-x-1/2 bg-ink" aria-hidden />
          <span className="absolute -bottom-5 left-1/2 h-2 w-2 -translate-x-1/2 bg-ink" aria-hidden />
        </p>
      )}

      <div className="relative">
        <div className={mood.effect}>
          <PetSprite
            species={pet.species}
            stage={pet.stage}
            form={pet.form}
            state={mood.display}
            size={160}
            speed={mood.speed}
            label={`${pet.name} the ${form ? form.label : info.label}, ${mood.label.toLowerCase()}`}
          />
        </div>
        {mood.display === 'sleeping' && (
          <div className="pointer-events-none absolute -right-2 top-0 font-pixel text-sm text-ink" aria-hidden>
            <span className="zzz absolute">Z</span>
            <span className="zzz absolute left-3 top-3 text-[10px]" style={{ animationDelay: '1s' }}>
              Z
            </span>
            <span className="zzz absolute left-5 top-6 text-[8px]" style={{ animationDelay: '2s' }}>
              Z
            </span>
          </div>
        )}
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        <div>
          <h1 className="text-sm sm:text-base">{pet.name}</h1>
          <p className="mt-2 font-pixel text-[10px] uppercase">
            {info.label} · {pet.stage}
          </p>
        </div>
        <XpProgress xp={pet.xp} nextStage={pet.nextStage} stageFloor={pet.stageXp} />
        <Link to="/card" className="btn-ghost px-3 py-2">
          Share card
        </Link>
      </div>
    </section>
  );
}
