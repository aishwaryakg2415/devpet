import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorMessage, fieldErrors } from '../api/client.js';
import { petApi } from '../api/endpoints.js';
import DailyGoalPicker from '../components/DailyGoalPicker.jsx';
import Loader from '../components/Loader.jsx';
import PetSprite from '../components/PetSprite.jsx';
import { SPECIES } from '../utils/species.js';

export default function Adopt() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState(SPECIES[0].id);
  const [dailyGoal, setDailyGoal] = useState(1);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Someone with a living pet has nothing to adopt; send them to it.
  useEffect(() => {
    petApi
      .mine()
      .then(({ pet }) => (pet ? navigate('/pet', { replace: true }) : setChecking(false)))
      .catch(() => setChecking(false));
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError('');
    try {
      await petApi.adopt({ name, species, dailyGoal });
      navigate('/pet', { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  };

  if (checking) return <Loader />;

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <h1 className="text-center text-sm sm:text-base">Choose your pet</h1>

      <fieldset>
        <legend className="label mb-4">Species</legend>
        <div className="grid gap-5 sm:grid-cols-3">
          {SPECIES.map((s) => {
            const selected = species === s.id;
            return (
              <label
                key={s.id}
                className={`card relative flex cursor-pointer flex-col items-center gap-3 p-4 text-center ${s.bg} ${
                  selected ? '' : 'opacity-70 hover:opacity-100'
                } has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-moss`}
              >
                <input
                  type="radio"
                  name="species"
                  value={s.id}
                  checked={selected}
                  onChange={() => setSpecies(s.id)}
                  className="sr-only"
                />
                {selected && (
                  <span className="absolute left-2 top-2 animate-blink font-pixel text-[10px]" aria-hidden>
                    ▶
                  </span>
                )}
                <PetSprite species={s.id} stage="baby" size={96} label={s.label} />
                <span className="font-pixel text-[10px] uppercase">{s.label}</span>
                <span className="text-lg leading-tight">{s.blurb}</span>
              </label>
            );
          })}
        </div>
        {errors.species && <p className="field-error">{errors.species}</p>}
      </fieldset>

      <div className="card">
        <label htmlFor="pet-name" className="label">
          Name
        </label>
        <input
          id="pet-name"
          className="input"
          value={name}
          maxLength={20}
          placeholder="e.g. Bitsy"
          onChange={(e) => setName(e.target.value)}
        />
        {errors.name && <p className="field-error">{errors.name}</p>}
        <div className="mt-6">
          <DailyGoalPicker value={dailyGoal} onChange={setDailyGoal} />
        </div>
        {formError && !Object.keys(errors).length && (
          <p className="alert mt-4" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn-primary mt-6 w-[calc(100%-8px)]" disabled={submitting || !name.trim()}>
          {submitting ? 'Hatching...' : 'Adopt'}
        </button>
      </div>
      <p className="text-center text-lg">
        Got an invite code?{' '}
        <Link to="/join" className="font-bold underline">
          Join a friend&apos;s pet instead
        </Link>
      </p>
    </form>
  );
}
