import { Link, Navigate } from 'react-router-dom';
import PetSprite from '../components/PetSprite.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { SPECIES } from '../utils/species.js';

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to="/pet" replace />;

  return (
    <section className="space-y-8 text-center">
      <div className="flex flex-wrap justify-center gap-4">
        {SPECIES.map((s) => (
          <PetSprite key={s.id} species={s.id} stage="baby" size={88} label={s.label} />
        ))}
      </div>
      <h1 className="text-base leading-loose sm:text-xl">
        Keep coding.
        <br />
        Keep it alive.
      </h1>
      <p className="mx-auto max-w-md text-2xl">
        DevPet is a tiny pixel pet that eats code. Solve a daily puzzle or push a commit to feed it.
        Skip too many days and... well, there&apos;s a graveyard.
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <Link to="/register" className="btn-primary">
          Adopt a pet
        </Link>
        <Link to="/login" className="btn-ghost">
          Continue
        </Link>
      </div>
      <p className="animate-blink font-pixel text-[10px] uppercase">Press start</p>
    </section>
  );
}
